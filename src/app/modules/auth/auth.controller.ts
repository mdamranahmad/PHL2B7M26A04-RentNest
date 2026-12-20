import { Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync";
import { authService } from "./auth.service";
import { sendResponse } from "../../utils/sendResponse";
import httpstatus from "http-status";
import config from "../../config";
import { defaultCookieOptions } from "../../config/cookie";
import { AppError } from "../../middlewares/appError";

// ================================================================
// A function to register user into the system
// ================================================================
const registerUser = catchAsync(async (req: Request, res: Response) => {
    const payload = req.body;

    // register and fetch registered userdata from database
    await authService.registerUser(payload);

    sendResponse(res, {
        success: true,
        statusCode: httpstatus.OK,
        message: "OTP sent to email for verification",
        data: null,
    });
});

// ================================================================
// A function to verify email for the newly registered user
// ================================================================
const verifyEmail = catchAsync(async (req: Request, res: Response) => {
    const payload = req.body;

    const { accessToken, refreshToken } =
        await authService.verifyEmail(payload);

    // Storage of accessToken in browser cookies
    res.cookie("accessToken", accessToken, {
        ...defaultCookieOptions,
        maxAge: 24 * 60 * 60 * 1000,
    });

    // Storage of refreshToken in browser cookies
    res.cookie("refreshToken", refreshToken, {
        ...defaultCookieOptions,
        maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    sendResponse(res, {
        success: true,
        statusCode: httpstatus.CREATED,
        message: "User Registration Successful.",
        data: { accessToken, refreshToken },
    });
});

// ================================================================
// A function to login user into the system using google oauth
// ================================================================
const googleLogin = catchAsync(async (req: Request, res: Response) => {
    const payload = req.body;

    // validation of credential and fetch data from database
    const { accessToken, refreshToken } =
        await authService.googleLogin(payload);

    // Storage of accessToken in browser cookies
    res.cookie("accessToken", accessToken, {
        ...defaultCookieOptions,
        maxAge: 24 * 60 * 60 * 1000,
    });

    // Storage of refreshToken in browser cookies
    res.cookie("refreshToken", refreshToken, {
        ...defaultCookieOptions,
        maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    sendResponse(res, {
        success: true,
        statusCode: httpstatus.OK,
        message: "User Login Successful",
        data: { accessToken, refreshToken },
    });
});

// ================================================================
// A function to login user into the system
// ================================================================
const loginUser = catchAsync(async (req: Request, res: Response) => {
    const payload = req.body;

    // validation of credential and fetch data from database
    const { accessToken, refreshToken } = await authService.loginUser(payload);

    // Storage of accessToken in browser cookies
    res.cookie("accessToken", accessToken, {
        ...defaultCookieOptions,
        maxAge: 24 * 60 * 60 * 1000,
    });

    // Storage of refreshToken in browser cookies
    res.cookie("refreshToken", refreshToken, {
        ...defaultCookieOptions,
        maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    console.log(res.getHeader("set-cookie"));

    sendResponse(res, {
        success: true,
        statusCode: httpstatus.OK,
        message: "User Login Successful",
        data: { accessToken, refreshToken },
    });
});

// ================================================================
// A function to login user with refresh token into the system
// ================================================================
const loginUserWithRefreshToken = catchAsync(
    async (req: Request, res: Response) => {
        const refrshToken = await req.cookies.refreshToken;
        // validation of credential and fetch data from database
        const { accessToken } =
            await authService.loginUserWithRefreshToken(refrshToken);

        // Storage of accessToken in browser cookies
        res.cookie("accessToken", accessToken, {
            ...defaultCookieOptions,
            maxAge: 24 * 60 * 60 * 1000,
        });

        sendResponse(res, {
            success: true,
            statusCode: httpstatus.OK,
            message: "User Login Successful",
            data: { accessToken },
        });
    },
);

// ================================================================
// A function to fetch user profile from the database
// ================================================================
const getProfile = catchAsync(async (req: Request, res: Response) => {
    const user = req.user;
    if (!user) {
        throw new AppError(httpstatus.FORBIDDEN, "User not logged in!");
    }

    const profile = await authService.getProfile(user.userId);

    sendResponse(res, {
        success: true,
        statusCode: httpstatus.OK,
        message: "User Profile Fetched Successfully",
        data: profile,
    });
});

// ================================================================
// A function to reset password request for user
// ================================================================
const forgetPassword = catchAsync(async (req: Request, res: Response) => {
    // Will be updated during front end development
    const payload = req.body;

    // register and fetch registered userdata from database
    await authService.forgetPassword(payload);

    sendResponse(res, {
        success: true,
        statusCode: httpstatus.OK,
        message: "OTP sent to email for verification",
        data: null,
    });
});

// ================================================================
// A function to verify email for the newly registered user
// ================================================================
const resetPassword = catchAsync(async (req: Request, res: Response) => {
    const payload = req.body;

    const { accessToken, refreshToken } =
        await authService.resetPassword(payload);

    // Storage of accessToken in browser cookies
    res.cookie("accessToken", accessToken, {
        ...defaultCookieOptions,
        maxAge: 24 * 60 * 60 * 1000,
    });

    // Storage of refreshToken in browser cookies
    res.cookie("refreshToken", refreshToken, {
        ...defaultCookieOptions,
        maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    sendResponse(res, {
        success: true,
        statusCode: httpstatus.CREATED,
        message: "Password Reset Successful.",
        data: { accessToken, refreshToken },
    });
});

// ================================================================
// A function to update profile for registered user
// ================================================================
const updateUserProfile = catchAsync(async (req: Request, res: Response) => {
    const payload = req.body;
    const user = req.user;
    if (!user) {
        throw new AppError(httpstatus.FORBIDDEN, "User not logged in!");
    }

    const result = await authService.updateUserProfile(payload, user.userId);

    sendResponse(res, {
        success: true,
        statusCode: httpstatus.OK,
        message: "Profile Updated Successfully.",
        data: result,
    });
});

// ================================================================
// A function to upload profile picture for registered user
// ================================================================
const uploadUserProfileIMage = catchAsync(
    async (req: Request, res: Response) => {
        const payload = req.file;
        const user = req.user;
        if (!user) {
            throw new AppError(httpstatus.FORBIDDEN, "User not logged in!");
        }

        if (!payload) {
            throw new AppError(httpstatus.NO_CONTENT, "No image uploaded!");
        }

        const result = await authService.uploadUserProfileIMage(
            payload.buffer,
            user.userId,
        );

        sendResponse(res, {
            success: true,
            statusCode: httpstatus.OK,
            message: "Profile Image Updated Successfully.",
            data: result,
        });
    },
);

// ================================================================
// A function to logout user from the system
// ================================================================
const logoutUser = catchAsync(async (req: Request, res: Response) => {
    res.clearCookie("accessToken", defaultCookieOptions);

    res.clearCookie("refreshToken", defaultCookieOptions);

    sendResponse(res, {
        success: true,
        statusCode: httpstatus.OK,
        message: "User logged out successfully.",
        data: null,
    });
});
// const registerUser = catchAsync(async (async (req: Request, res: Response) => {});

export const authController = {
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
    logoutUser,
};
