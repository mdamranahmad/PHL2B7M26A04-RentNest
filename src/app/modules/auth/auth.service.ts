import config from "../../config";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../middlewares/appError";
import {
    IForgetPassword,
    IGoogleLoginPayload,
    ILoginUser,
    IRedisForgetPasswordPayload,
    IRedisRegisterPayload,
    IResetPassword,
    IUpdateUserProfilePayload,
    IUserRegisterPayload,
    IVerifyEmail,
} from "./auth.interface";
import bcrypt from "bcrypt";
import httpStatus from "http-status";
import { jwtUtils } from "../../utils/jwt";
import { JwtPayload, SignOptions } from "jsonwebtoken";
import crypto from "crypto";
import { redisClient } from "../../lib/redis";
import { transporter } from "../../lib/nodemailer";
import path from "path";
import ejs from "ejs";
import {
    AuthProvider,
    Role,
    UserStatus,
} from "../../../../generated/prisma/enums";
import { googleClient } from "../../lib/googleAuth";
import { TokenPayload } from "google-auth-library";
import { accessRefreshTokenGenerate } from "../../utils/accessRefreshTokenGenerate";
import { cloudinary } from "../../lib/cloudinary";
import { UploadApiResponse } from "cloudinary";

// ================================================================
// A function to register user into the system
// ================================================================
const registerUser = async (payload: IUserRegisterPayload) => {
    // Striping password and relations which are unavailale during registration from payload
    const { name, email, password } = payload;

    // Checks if the user already exists in the system
    const isUserExists = await prisma.user.findUnique({
        where: { email: payload.email.trim().toLocaleLowerCase() },
        select: { id: true, email: true },
    });

    if (isUserExists) {
        throw new AppError(httpStatus.CONFLICT, "User Already Exists.");
    }

    // Create password hash for security concern
    const passwordHash = await bcrypt.hash(
        password,
        Number(config.bcrypt_salt_rounds),
    );

    // // Register user into the system
    // const registeredUser = await prisma.user.create({
    //     data: { ...userPayload, passwordHash },
    // });

    // Cache user data in redis for email verification
    const redisPayloadKey = `registration-payload: ${email}`;
    const otpValue = crypto.randomInt(100000, 1000000).toString();
    const redisPayload = { name, email, passwordHash, otpValue };

    if (config.node_env === "development") {
        console.log(`${redisPayload.email}: ${otpValue}`);
    }

    await redisClient.set(redisPayloadKey, JSON.stringify(redisPayload), {
        expiration: {
            type: "EX",
            value: 60 * 5,
        },
    });

    const templatePath = path.join(
        process.cwd(),
        "src/app/templates/verify-email.ejs",
    );

    const html = await ejs.renderFile(templatePath, {
        appName: "RentNest",
        name,
        otpValue,
        expiresIn: "5 Minutes",
        supportEmail: "support@rentnest.com",
    });

    await transporter.sendMail({
        from: config.email_sender,
        to: email,
        subject: "Verify Your Email Address",
        html,
    });

    return null;
};

// ================================================================
// A function to verify email for newly registered user
// ================================================================
const verifyEmail = async (payload: IVerifyEmail) => {
    const { email, otp } = payload;

    // Checks if the user already exists in the system
    const isUserExists = await prisma.user.findUnique({
        where: { email: payload.email.trim().toLocaleLowerCase() },
        select: { id: true, email: true },
    });

    if (isUserExists) {
        throw new AppError(httpStatus.CONFLICT, "User Already Exists.");
    }

    // Check user data in redis for email verification
    const redisPayloadKey = `registration-payload: ${email}`;

    const redisPayloadJson = await redisClient.get(redisPayloadKey);

    if (!redisPayloadJson) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Something went wrong! Please register again",
        );
    }

    const redisPayload: IRedisRegisterPayload = JSON.parse(redisPayloadJson);

    if (redisPayload.otpValue !== otp) {
        throw new AppError(httpStatus.BAD_REQUEST, "OTP does not match!");
    }

    const user = await prisma.user.create({
        data: {
            name: redisPayload.name,
            email: redisPayload.email,
            passwordHash: redisPayload.passwordHash,
            role: Role.TENANT,
            emailVerified: true,
            tenant: {
                create: {
                    name: redisPayload.name,
                    email: redisPayload.email,
                },
            },
        },
        select: { id: true, name: true, email: true, role: true },
    });

    await redisClient.del(redisPayloadKey);

    const templatePath = path.join(
        process.cwd(),
        "src/app/templates/welcome-email.ejs",
    );

    const html = await ejs.renderFile(templatePath, {
        appName: "RentNest",
        name: user.name,
        supportEmail: "support@rentnest.com",
    });

    await transporter.sendMail({
        from: config.email_sender,
        to: user.email,
        subject: "Welcome to RentNest",
        html,
    });

    const tokenPayload = {
        userId: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
    };

    const { accessToken, refreshToken } =
        accessRefreshTokenGenerate(tokenPayload);

    return { accessToken, refreshToken };
};

// ================================================================
// A function to login user into the system using google oauth
// ================================================================
const googleLogin = async (payload: IGoogleLoginPayload) => {
    // Get User Payload from Google
    let googleIdTokenPayload: TokenPayload | null | undefined = null;
    try {
        const ticket = await googleClient.verifyIdToken({
            idToken: payload.googleIdToken,
            audience: config.google_client_id,
        });

        googleIdTokenPayload = ticket.getPayload();
    } catch (error) {
        console.log("Google IdToken Verification Failed! ", error);
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Invalid or Expired Google IdToken!",
        );
    }

    // Check The Errors from Google Login
    if (!googleIdTokenPayload) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Invalid or Expired Google IdToken!",
        );
    }

    if (!googleIdTokenPayload.email) {
        throw new AppError(httpStatus.BAD_REQUEST, "Google Email Not Found!");
    }

    if (!googleIdTokenPayload.name) {
        throw new AppError(httpStatus.BAD_REQUEST, "Google Name Not Found!");
    }

    // Check if the user exists
    const isUserExistsWithGoogleAuth = await prisma.user.findUnique({
        where: {
            email: googleIdTokenPayload.email,
            role: Role.TENANT,
            googleId: googleIdTokenPayload.sub,
        },
        select: {
            id: true,
            name: true,
            email: true,
            role: true,
            emailVerified: true,
            status: true,
            isDeleted: true,
        },
    });

    let user = isUserExistsWithGoogleAuth;

    if (!isUserExistsWithGoogleAuth) {
        const isUserExistsWithCredentials = await prisma.user.findUnique({
            where: {
                email: googleIdTokenPayload.email,
                role: Role.TENANT,
                authProvider: AuthProvider.CREDENTIAL,
            },
        });

        if (isUserExistsWithCredentials) {
            if (!isUserExistsWithCredentials?.emailVerified) {
                throw new AppError(
                    httpStatus.BAD_REQUEST,
                    "Email not verified!",
                );
            }

            if (isUserExistsWithCredentials?.status === UserStatus.BANNED) {
                throw new AppError(
                    httpStatus.BAD_REQUEST,
                    "User has limited access!",
                );
            }

            if (isUserExistsWithCredentials?.isDeleted) {
                throw new AppError(httpStatus.BAD_REQUEST, "User is deleted!");
            }

            user = await prisma.user.update({
                where: {
                    id: isUserExistsWithCredentials.id,
                },
                data: {
                    googleId: googleIdTokenPayload.sub,
                },
            });
        } else {
            user = await prisma.user.create({
                data: {
                    name: googleIdTokenPayload.name,
                    email: googleIdTokenPayload.email,
                    role: Role.TENANT,
                    googleId: googleIdTokenPayload.sub,
                    authProvider: AuthProvider.GOOGLE,
                    profilePhoto: googleIdTokenPayload.picture,
                    emailVerified: true,
                    tenant: {
                        create: {
                            name: googleIdTokenPayload.name,
                            email: googleIdTokenPayload.email,
                        },
                    },
                },
            });

            const templatePath = path.join(
                process.cwd(),
                "src/app/templates/welcome-email.ejs",
            );

            const templateData = {
                appName: "RentNest",
                name: user.name,
                supportEmail: "support@rentnest.com",
            };

            const html = await ejs.renderFile(templatePath, templateData);

            await transporter.sendMail({
                from: config.email_sender,
                to: user.email,
                subject: "Welcome to RentNest",
                html,
            });
        }
    }

    if (!user) {
        throw new AppError(httpStatus.BAD_REQUEST, "User not found!");
    }

    if (!user?.emailVerified) {
        throw new AppError(httpStatus.BAD_REQUEST, "Email not verified!");
    }

    if (user?.status === UserStatus.BANNED) {
        throw new AppError(httpStatus.BAD_REQUEST, "User has limited access!");
    }

    if (user?.isDeleted) {
        throw new AppError(httpStatus.BAD_REQUEST, "User is deleted!");
    }

    const tokenPayload = {
        userId: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
    };

    const { accessToken, refreshToken } =
        accessRefreshTokenGenerate(tokenPayload);

    return { accessToken, refreshToken };
};

// ================================================================
// A function to login user into the system
// ================================================================
const loginUser = async (payload: ILoginUser) => {
    const { password } = payload;

    // Check if the user exists
    const user = await prisma.user.findUnique({
        where: { email: payload.email.trim().toLocaleLowerCase() },
        select: {
            id: true,
            name: true,
            email: true,
            passwordHash: true,
            role: true,
            isDeleted: true,
            status: true,
        },
    });

    if (!user) {
        throw new AppError(httpStatus.BAD_REQUEST, "user does not exists!");
    }

    if (!user.passwordHash) {
        throw new AppError(httpStatus.BAD_REQUEST, "user does not exists!");
    }

    // Check if the User have proper credentials
    const isPasswordMatch = await bcrypt.compare(password, user.passwordHash);

    if (!isPasswordMatch) {
        throw new AppError(httpStatus.UNAUTHORIZED, "Invaild Credentials");
    }

    // Check if the user has proper access
    if (user.status === "BANNED") {
        throw new AppError(httpStatus.FORBIDDEN, "User Account Suspended");
    }

    if (user.isDeleted) {
        throw new AppError(httpStatus.FORBIDDEN, "User Account Terminated");
    }

    const tokenPayload = {
        userId: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
    };

    const { accessToken, refreshToken } =
        accessRefreshTokenGenerate(tokenPayload);

    return { accessToken, refreshToken };
};
// ================================================================
// A function to login user with refreshToken into the system
// ================================================================
const loginUserWithRefreshToken = async (token: string) => {
    const verifiedRefreshToken = jwtUtils.tokenVerification(
        token,
        config.jwt_refresh_secret_key,
    );

    if (!verifiedRefreshToken) {
        throw new AppError(httpStatus.NOT_FOUND, "Invalid Refresh Token!");
    }

    const { id, name, email, role } = verifiedRefreshToken as JwtPayload;

    const user = await prisma.user.findUnique({
        where: {
            id,
            name,
            email,
            role,
        },
        select: {
            id: true,
            name: true,
            email: true,
            role: true,
            status: true,
            isDeleted: true,
        },
    });

    if (!user) {
        throw new AppError(httpStatus.BAD_REQUEST, "user does not exists!");
    }

    // Check if the user has proper access
    if (user.status === "BANNED") {
        throw new AppError(httpStatus.FORBIDDEN, "User Account Suspended");
    }

    if (user.isDeleted) {
        throw new AppError(httpStatus.FORBIDDEN, "User Account Terminated");
    }

    const tokenPayload = {
        userId: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
    };

    // Generation of Access Token
    const { accessToken } = accessRefreshTokenGenerate(tokenPayload);

    return { accessToken };
};

// ================================================================
// A function to fetch user profile from the database
// ================================================================
const getProfile = async (userId: string) => {
    const user = await prisma.user.findUnique({
        where: {
            id: userId,
        },
        omit: {
            passwordHash: true,
        },
        include: {
            landLord: true,
            tenant: true,
        },
    });
    return user;
};

// ================================================================
// A function to reset password request for user
// ================================================================
const forgetPassword = async (payload: IForgetPassword) => {
    // Striping password and relations which are unavailale during registration from payload
    // const { email } = payload;

    // Checks if the user already exists in the system
    const isUserExists = await prisma.user.findUnique({
        where: { email: payload.email.trim().toLocaleLowerCase() },
        select: {
            id: true,
            email: true,
            status: true,
            isDeleted: true,
            emailVerified: true,
            googleId: true,
            authProvider: true,
        },
    });

    if (!isUserExists) {
        throw new AppError(httpStatus.BAD_REQUEST, "user does not exists!");
    }

    // Check if the user has proper access
    if (isUserExists.status === "BANNED") {
        throw new AppError(httpStatus.FORBIDDEN, "User Account Suspended!");
    }

    if (isUserExists.isDeleted) {
        throw new AppError(httpStatus.FORBIDDEN, "User Account Terminated!");
    }

    if (!isUserExists.emailVerified) {
        throw new AppError(httpStatus.FORBIDDEN, "Email Not Verified!");
    }

    if (
        isUserExists.googleId &&
        isUserExists.authProvider === AuthProvider.GOOGLE
    ) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "User Has Account With Google!",
        );
    }

    // // Register user into the system
    // const registeredUser = await prisma.user.create({
    //     data: { ...userPayload, passwordHash },
    // });

    // Cache user data in redis for email verification
    const redisPayloadKey = `forget-password-payload: ${isUserExists.email}`;
    const otpValue = crypto.randomInt(100000, 1000000).toString();
    const redisPayload = { redisPayloadKey, otpValue };

    if (config.node_env === "development") {
        console.log(`${redisPayload.redisPayloadKey}: ${otpValue}`);
    }

    await redisClient.set(redisPayloadKey, JSON.stringify(redisPayload), {
        expiration: {
            type: "EX",
            value: 60 * 5,
        },
    });

    const templatePath = path.join(
        process.cwd(),
        "src/app/templates/forget-password.ejs",
    );

    const html = await ejs.renderFile(templatePath, {
        appName: "RentNest",
        otpValue,
        expiresIn: "5 Minutes",
        supportEmail: "support@rentnest.com",
        resetUrl: "#",
    });

    await transporter.sendMail({
        from: config.email_sender,
        to: isUserExists.email,
        subject: "Password Reset Request",
        html,
    });

    return null;
};

// ================================================================
// A function to verify email and reset password for user
// ================================================================
const resetPassword = async (payload: IResetPassword) => {
    const { otpValue, password } = payload;

    // Checks if the user already exists in the system
    const isUserExists = await prisma.user.findUnique({
        where: { email: payload.email.trim().toLocaleLowerCase() },
        select: {
            id: true,
            email: true,
            status: true,
            isDeleted: true,
            emailVerified: true,
            googleId: true,
            authProvider: true,
        },
    });

    if (!isUserExists) {
        throw new AppError(httpStatus.BAD_REQUEST, "user does not exists!");
    }

    // Check if the user has proper access
    if (isUserExists.status === "BANNED") {
        throw new AppError(httpStatus.FORBIDDEN, "User Account Suspended");
    }

    if (isUserExists.isDeleted) {
        throw new AppError(httpStatus.FORBIDDEN, "User Account Terminated");
    }

    if (!isUserExists.emailVerified) {
        throw new AppError(httpStatus.FORBIDDEN, "Email Not Verified!");
    }

    if (
        isUserExists.googleId &&
        isUserExists.authProvider === AuthProvider.GOOGLE
    ) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "User Has Account With Google!",
        );
    }

    // Create password hash for security concern
    const passwordHash = await bcrypt.hash(
        password,
        Number(config.bcrypt_salt_rounds),
    );

    // Check user data in redis for email verification
    const redisPayloadKey = `forget-password-payload: ${isUserExists.email}`;

    const redisPayloadJson = await redisClient.get(redisPayloadKey);

    if (!redisPayloadJson) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Something went wrong! Please register again",
        );
    }

    const redisPayload: IRedisForgetPasswordPayload =
        JSON.parse(redisPayloadJson);

    if (redisPayload.otpValue !== otpValue) {
        throw new AppError(httpStatus.BAD_REQUEST, "OTP does not match!");
    }

    const user = await prisma.user.update({
        where: { email: isUserExists.email },
        data: {
            passwordHash: passwordHash,
        },
        select: { id: true, name: true, email: true, role: true },
    });

    await redisClient.del(redisPayloadKey);

    const templatePath = path.join(
        process.cwd(),
        "src/app/templates/reset-password.ejs",
    );

    const html = await ejs.renderFile(templatePath, {
        appName: "RentNest",
        name: user.name,
        supportEmail: "support@rentnest.com",
    });

    await transporter.sendMail({
        from: config.email_sender,
        to: user.email,
        subject: "Your Password Has Been Reset",
        html,
    });

    const tokenPayload = {
        userId: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
    };

    const { accessToken, refreshToken } =
        accessRefreshTokenGenerate(tokenPayload);

    return { accessToken, refreshToken };
};

// ================================================================
// A function to update profile for registered user
// ================================================================
const updateUserProfile = async (
    payload: IUpdateUserProfilePayload,
    userId: string,
) => {
    const { name, age, contactNo, address } = payload;

    // Checks if the user already exists in the system
    const isUserExists = await prisma.user.findUnique({
        where: { id: userId },
        select: {
            id: true,
            email: true,
            status: true,
            isDeleted: true,
            emailVerified: true,
            googleId: true,
            authProvider: true,
        },
    });

    if (!isUserExists) {
        throw new AppError(httpStatus.BAD_REQUEST, "user does not exists!");
    }

    // Check if the user has proper access
    if (isUserExists.status === "BANNED") {
        throw new AppError(httpStatus.FORBIDDEN, "User Account Suspended");
    }

    if (isUserExists.isDeleted) {
        throw new AppError(httpStatus.FORBIDDEN, "User Account Terminated");
    }

    if (!isUserExists.emailVerified) {
        throw new AppError(httpStatus.FORBIDDEN, "Email Not Verified!");
    }

    if (
        isUserExists.googleId &&
        isUserExists.authProvider === AuthProvider.GOOGLE
    ) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "User Has Account With Google!",
        );
    }

    const user = await prisma.user.update({
        where: { id: isUserExists.id },
        data: { name, age, contactNo, address },
        select: { id: true, name: true, email: true, role: true },
    });

    return user;
};

// ================================================================
// A function to upload profile picture for registered user
// ================================================================
const uploadUserProfileIMage = async (buffer: Buffer, userId: string) => {
    // Checks if the user already exists in the system
    const isUserExists = await prisma.user.findUnique({
        where: { id: userId },
        select: {
            id: true,
            email: true,
            status: true,
            isDeleted: true,
            emailVerified: true,
            googleId: true,
            authProvider: true,
            imageUrl: true,
            imagePublicId: true,
        },
    });

    if (!isUserExists) {
        throw new AppError(httpStatus.BAD_REQUEST, "user does not exists!");
    }

    // Check if the user has proper access
    if (isUserExists.status === "BANNED") {
        throw new AppError(httpStatus.FORBIDDEN, "User Account Suspended");
    }

    if (isUserExists.isDeleted) {
        throw new AppError(httpStatus.FORBIDDEN, "User Account Terminated");
    }

    if (!isUserExists.emailVerified) {
        throw new AppError(httpStatus.FORBIDDEN, "Email Not Verified!");
    }

    const cloudinaryResult = await new Promise<UploadApiResponse>(
        (resolve, reject) => {
            cloudinary.uploader
                .upload_stream(
                    {
                        resource_type: "auto",
                    },
                    async (error, result) => {
                        if (error) {
                            console.log("UploadProfileImage Error: ", error);
                            // throw new AppError(
                            //     httpStatus.BAD_REQUEST,
                            //     error.message,
                            // );
                            return reject(error);
                        }

                        if (!result) {
                            throw new AppError(
                                httpStatus.BAD_REQUEST,
                                "No result from cloudinary",
                            );
                        }

                        resolve(result);
                    },
                )
                .end(buffer);
        },
    );

    const updatedUser = await prisma.user.update({
        where: { id: isUserExists.id },
        data: {
            imageUrl: cloudinaryResult.secure_url,
            imagePublicId: cloudinaryResult.public_id,
        },
        select: {
            id: true,
            name: true,
            email: true,
            role: true,
            imageUrl: true,
            imagePublicId: true,
        },
    });

    if (isUserExists.imagePublicId && isUserExists.imageUrl) {
        await cloudinary.uploader.destroy(isUserExists.imagePublicId);
    }

    return updatedUser;
};

export const authService = {
    registerUser,
    verifyEmail,
    googleLogin,
    loginUser,
    getProfile,
    loginUserWithRefreshToken,
    forgetPassword,
    resetPassword,
    updateUserProfile,
    uploadUserProfileIMage,
};

/**
{
  asset_id: 'f6baea7b5daf991ffa57e5ca1d38f763',
  public_id: 'lhkduk4kevdqmnnzgdfe',
  version: 1795979197,
  version_id: '017d9c8d5899d3febb1c7295edda8f5f',
  signature: 'a74a3439232bd9f45da711a8517a75f624692a19',
  width: 1080,
  height: 699,
  format: 'jpg',
  resource_type: 'image',
  created_at: '2026-11-29T19:06:37Z',
  tags: [],
  bytes: 65636,
  type: 'upload',
  etag: 'ce689b22206fd005f4e6ed2f7ce5e746',
  placeholder: false,
  url: 'http://res.cloudinary.com/at66v6up/image/upload/v1795979197/lhkduk4kevdqmnnzgdfe.jpg',
  secure_url: 'https://res.cloudinary.com/at66v6up/image/upload/v1795979197/lhkduk4kevdqmnnzgdfe.jpg',
  asset_folder: '',
  display_name: 'lhkduk4kevdqmnnzgdfe',
  original_filename: 'file',
  api_key: '119659977945955'
} 
 
 */
