import { UploadApiResponse } from "cloudinary";
import {
    AvailabilityStatus,
    LlRegiAppStatus,
    LlRegiStatus,
    Role,
    UserStatus,
} from "../../../../generated/prisma/enums";
import { cloudinary } from "../../lib/cloudinary";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../middlewares/appError";
import {
    ICreatePropertyPayloadBody,
    ICreatePropertyPayloadBuffers,
    // IProperties,
    IRegisterLandlordPayloadBody,
    IRegisterLandlordPayloadFiles,
    IUpdateProperties,
} from "./landlord.interface";
import httpStatus from "http-status";
import crypto from "crypto";
import path from "path";
import ejs from "ejs";
import { transporter } from "../../lib/nodemailer";
import config from "../../config";
import { IUser } from "../auth/auth.interface";
import { PropertyWhereInput } from "../../../../generated/prisma/models";
import { IPropertyQuery } from "../admin/admin.interface";

// ================================================================
// A function to register as landlord into the system
// ================================================================
const registerAsLandlord = async (
    // payload: IRegisterLandlordPayloadBody,
    bufferFile: IRegisterLandlordPayloadFiles,
    user: IUser,
) => {
    // Checks if the user already exists in the system
    const isUserExists = await prisma.user.findUnique({
        where: { id: user.userId },
        select: {
            id: true,
            name: true,
            email: true,
            status: true,
            isDeleted: true,
            emailVerified: true,
            role: true,
            landLord: true,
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

    if (isUserExists.landLord?.userId === user.userId) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "user already applied as landlord!",
        );
    }

    if (isUserExists.role === Role.LANDLORD) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "User already registered as landlord!",
        );
    }

    const [
        // idFrontUploadResult,
        // idBackImageUploadResult,
        titleDeedsUploadResults,
    ] = await Promise.all([
        // await new Promise<UploadApiResponse>((resolve, reject) => {
        //     cloudinary.uploader
        //         .upload_stream(
        //             { resource_type: "auto" },
        //             async (error, result) => {
        //                 if (error) {
        //                     return reject(error);
        //                 }

        //                 if (!result) {
        //                     return reject(
        //                         new Error(
        //                             "No upload result returmed from cloudinary for ID front image!",
        //                         ),
        //                     );
        //                 }

        //                 resolve(result);
        //             },
        //         )
        //         .end(bufferFile.idFrontImage?.buffer);
        // }),

        // await new Promise<UploadApiResponse>((resolve, reject) => {
        //     cloudinary.uploader
        //         .upload_stream(
        //             { resource_type: "auto" },
        //             async (error, result) => {
        //                 if (error) {
        //                     return reject(error);
        //                 }

        //                 if (!result) {
        //                     return reject(
        //                         new Error(
        //                             "No upload result returned from cloudinery for ID back image!",
        //                         ),
        //                     );
        //                 }

        //                 resolve(result);
        //             },
        //         )
        //         .end(bufferFile.idBackImage?.buffer);
        // }),

        await Promise.all(
            bufferFile.titleDeeds.map((deed) => {
                return new Promise<UploadApiResponse>((resolve, reject) => {
                    cloudinary.uploader
                        .upload_stream(
                            { resource_type: "auto" },
                            async (error, result) => {
                                if (error) {
                                    return reject(error);
                                }

                                if (!result) {
                                    return reject(
                                        new Error(
                                            "No upload result returened from cloudinary for deeds!",
                                        ),
                                    );
                                }

                                resolve(result);
                            },
                        )
                        .end(deed.buffer);
                });
            }),
        ),
    ]);

    const generateTrackingId = (prefix: "LND" | "REQ" | "PAY"): string => {
        const year = new Date().getFullYear();
        const randomCode = crypto.randomBytes(3).toString("hex").toUpperCase();
        return `${prefix}-${year}-${randomCode}`;
    };

    // const landlord = await prisma.landlord.create({
    //     data: {
    //         name: isUserExists.name,
    //         email: isUserExists.email,
    //         nidNo: payload.nidNo,
    //         idFrontImageUrl: idFrontUploadResult.secure_url,
    //         idFrontImagePublicId: idFrontUploadResult.public_id,
    //         idBackImageUrl: idBackImageUploadResult.secure_url,
    //         idBackImagePublicId: idBackImageUploadResult.public_id,
    //         passportNo: payload.passportNo,
    //         drivingLicense: payload.drivingLicense,
    //         registrationStatus: LlRegiStatus.PENDING_VERIFICATION,
    //         userId: isUserExists.id,
    //     },
    // });

    const application = await prisma.userApplication.create({
        data: {
            name: isUserExists.name,
            email: isUserExists.email,
            trackingId: generateTrackingId("LND"),
            titleDeeds: titleDeedsUploadResults.map((deed) => ({
                url: deed.secure_url,
                publicId: deed.public_id,
            })),
            regiAppStatus: LlRegiAppStatus.PENDING_VERIFICATION,
            userId: isUserExists.id,
        },
    });

    const templatePath = path.join(
        process.cwd(),
        "src/app/templates/application-under-review.ejs",
    );

    const templateData = {
        appName: "RentNest",
        name: application.name,
        applicationId: application.trackingId,
        supportEmail: "support@rentnest.com",
    };

    const html = await ejs.renderFile(templatePath, templateData);

    await transporter.sendMail({
        from: config.email_sender,
        to: application.email,
        subject: "Landlord Application Received",
        html,
    });

    return application;
};

// ================================================================
// A function to fetch all proeprties for the user from the system
// ================================================================
const getAllPropertiesForUser = async (
    query: IPropertyQuery,
    landLord: IUser,
) => {
    const islandLordExists = await prisma.landlord.findUnique({
        where: { userId: landLord.userId },
        include: {
            user: {
                select: {
                    emailVerified: true,
                    status: true,
                    isDeleted: true,
                    role: true,
                },
            },
        },
    });

    if (!islandLordExists) {
        throw new AppError(httpStatus.NOT_FOUND, "Landlord does not exists!");
    }

    if (!islandLordExists.user.emailVerified) {
        throw new AppError(httpStatus.BAD_REQUEST, "Email not varified!");
    }

    if (islandLordExists.isDeleted || islandLordExists.user.isDeleted) {
        throw new AppError(httpStatus.BAD_REQUEST, "User is deleted!");
    }

    if (islandLordExists.user.status === "BANNED") {
        throw new AppError(httpStatus.BAD_REQUEST, "User access is limited!");
    }

    if (islandLordExists.user.role !== Role.LANDLORD) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "User is not registered as a landlord!",
        );
    }

    const page = query.page ? Number(query.page) : 1;
    const limit = query.limit ? Number(query.limit) : 10;
    const skip = (page - 1) * limit;
    const sortBy = query.sortBy ? query.sortBy : "createdAt";
    const sortOrder = query.sortOrder ? query.sortOrder : "desc";

    const andCondition: PropertyWhereInput[] = [];

    // Implement trimming for searchTerm to avaoid api call for empty string

    if (query.searchTerm && typeof query.searchTerm === "string") {
        andCondition.push({
            OR: [
                {
                    title: {
                        contains: query.searchTerm,
                        mode: "insensitive",
                    },
                },
                {
                    description: {
                        contains: query.searchTerm,
                        mode: "insensitive",
                    },
                },
                {
                    location: {
                        contains: query.searchTerm,
                        mode: "insensitive",
                    },
                },
            ],
        });
    }

    // Implement filter option based on availability
    if (query.isAvailable) {
        andCondition.push({
            isAvailable: query.isAvailable,
        });
    }

    // For checking purpose only, will not be available in final version
    // if (query.isDeleted && query.isDeleted !== undefined) {
    //     const isDeleted =
    //     typeof query.isDeleted === "boolean" ?
    //     query.isDeleted :
    //     query.isDeleted === "true" ?
    //     true :
    //     query.isDeleted === "false" ?
    //     false :
    //     undefined;

    //     andCondition.push({
    //         isDeleted: query.isDeleted,
    //     });
    // }

    // Implement ammenities search option
    // implement search option for price range

    // Default condition
    andCondition.push({
        landLordId: landLord.userId,
        isDeleted: false,
    });

    const properties = await prisma.property.findMany({
        where: {
            AND: andCondition.length > 0 ? andCondition : undefined,
        },
        take: limit,
        skip,
        orderBy: {
            [sortBy]: sortOrder,
        },
    });

    const totalPropertyCount = await prisma.property.count({
        where: { AND: andCondition },
    });

    return {
        properties,
        meta: {
            page,
            limit,
            total: totalPropertyCount,
            totalPages: Math.ceil(totalPropertyCount / limit),
        },
    };
};

// ================================================================
// A function to create property into the system
// ================================================================
const createProperties = async (
    payload: ICreatePropertyPayloadBody,
    bufferFiles: ICreatePropertyPayloadBuffers,
    landLord: IUser,
) => {
    // Payload Destructure
    const { title, description, location, price, amenities, category } =
        payload;

    // Check if user exists
    const isLandlordExists = await prisma.landlord.findUnique({
        where: { userId: landLord.userId },
        select: {
            id: true,
            name: true,
            email: true,
            isDeleted: true,
            registrationStatus: true,
            user: {
                select: {
                    id: true,
                    emailVerified: true,
                    isDeleted: true,
                    role: true,
                },
            },
        },
    });

    if (!isLandlordExists) {
        throw new AppError(httpStatus.NOT_FOUND, "Landlord does not exists!");
    }

    if (isLandlordExists.isDeleted || isLandlordExists.user.isDeleted) {
        throw new AppError(httpStatus.FORBIDDEN, "User is deleted!");
    }

    if (
        isLandlordExists.registrationStatus !== LlRegiStatus.APPROVED ||
        isLandlordExists.user.role !== Role.LANDLORD
    ) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "Landlord status not approved!",
        );
    }

    if (!isLandlordExists.user.emailVerified) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "User email is not varified!",
        );
    }

    // console.log(payload)
    // Find category for new property
    const isCategoryExists = await prisma.category.findUnique({
        where: { categoryType: category },
    });

    if (!isCategoryExists) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Property category not found!",
        );
    }

    const [thumbnailUploadResult, imageUploadResults] = await Promise.all([
        await new Promise<UploadApiResponse>((resolve, reject) => {
            cloudinary.uploader
                .upload_stream(
                    { resource_type: "image" },
                    async (error, result) => {
                        if (error) {
                            return reject(error);
                        }

                        if (!result) {
                            return reject(
                                new Error(
                                    "No upload result returned from cloudinary for thumbnail upload!",
                                ),
                            );
                        }

                        resolve(result);
                    },
                )
                .end(bufferFiles.thumbnail?.buffer);
        }),

        await Promise.all(
            bufferFiles.images.map((image) => {
                return new Promise<UploadApiResponse>((resolve, reject) => {
                    cloudinary.uploader
                        .upload_stream(
                            { resource_type: "image" },
                            async (error, result) => {
                                if (error) {
                                    return reject(error);
                                }

                                if (!result) {
                                    return reject(
                                        new Error(
                                            "No upload result returned from cloudinary for images!",
                                        ),
                                    );
                                }

                                resolve(result);
                            },
                        )
                        .end(image.buffer);
                });
            }),
        ),
    ]);

    // Create new properties in database
    await prisma.property.create({
        data: {
            title,
            description,
            location,
            price,
            amenities,
            thumbnailUrl: thumbnailUploadResult.secure_url,
            thumbnailPublicId: thumbnailUploadResult.public_id,
            images: imageUploadResults.map((image) => ({
                url: image.secure_url,
                publicId: image.public_id,
            })),
            categoryId: isCategoryExists.id,
            landLordId: isLandlordExists.user.id,
            // landLordId: landLord.userId,
        },
    });
};

// ================================================================
// A function to update property listings into the system
// ================================================================
const updateProperties = async (
    payload: IUpdateProperties,
    propertyId: string,
    landLord: IUser,
) => {
    // payload will be restructured to contain both propertyId and req.body

    // check if property exists
    const isPropertyExists = await prisma.property.findUnique({
        where: { id: propertyId, landLordId: landLord.userId },
    });

    if (!isPropertyExists || isPropertyExists.isDeleted) {
        throw new AppError(httpStatus.NOT_FOUND, "Property does not exists");
    }

    const isLandlordExists = await prisma.user.findUnique({
        where: {
            id: landLord.userId,
        },
        select: {
            emailVerified: true,
            status: true,
            isDeleted: true,
            landLord: {
                select: {
                    isDeleted: true,
                },
            },
        },
    });

    if (
        !isLandlordExists ||
        isLandlordExists.isDeleted ||
        isLandlordExists.landLord?.isDeleted
    ) {
        throw new AppError(httpStatus.NOT_FOUND, "User not found!");
    }

    if (!isLandlordExists.emailVerified) {
        throw new AppError(httpStatus.BAD_REQUEST, "Email not varified!");
    }

    if (isLandlordExists.status === UserStatus.BANNED) {
        throw new AppError(httpStatus.BAD_REQUEST, "User has limited access!");
    }

    return await prisma.property.update({
        where: {
            id: isPropertyExists.id,
        },
        data: {
            ...payload,
        },
    });
};

// ================================================================
// A function to update image of a listed property
// ================================================================
// Will be implemented

// ================================================================
// A function to delete property listings into the system
// ================================================================
const deleteProperties = async (propertyId: string, landLord: IUser) => {
    const isLandlordExists = await prisma.user.findUnique({
        where: {
            id: landLord.userId,
        },
        select: {
            emailVerified: true,
            status: true,
            isDeleted: true,
            landLord: {
                select: {
                    isDeleted: true,
                },
            },
        },
    });

    if (
        !isLandlordExists ||
        isLandlordExists.isDeleted ||
        isLandlordExists.landLord?.isDeleted
    ) {
        throw new AppError(httpStatus.NOT_FOUND, "User not found!");
    }

    if (!isLandlordExists.emailVerified) {
        throw new AppError(httpStatus.BAD_REQUEST, "Email not varified!");
    }

    if (isLandlordExists.status === UserStatus.BANNED) {
        throw new AppError(httpStatus.BAD_REQUEST, "User has limited access!");
    }

    // check if property exists
    const isPropertyExists = await prisma.property.findUnique({
        where: { id: propertyId, landLordId: landLord.userId },
    });

    if (!isPropertyExists || isPropertyExists.isDeleted) {
        throw new AppError(httpStatus.NOT_FOUND, "Property does not exists");
    }

    if (isPropertyExists.isAvailable === AvailabilityStatus.RENTED) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Property is in use, can not delet!",
        );
    }

    // implement transaction
    // implement handling of pending rent request status of the involved property

    await prisma.property.update({
        where: {
            id: isPropertyExists.id,
        },
        data: {
            isDeleted: true,
        },
    });

    return null;

    // return await prisma.$transaction(async (tx) => {
    //     const property = await tx.property.findFirst({
    //         where: {
    //             id,
    //             landLordId,
    //         },
    //     });

    //     if (!property) {
    //         throw new AppError(
    //             httpStatus.NOT_FOUND,
    //             "Property not found or unauthorized access!",
    //         );
    //     }

    //     if (property.isAvailable === "RENTED") {
    //         throw new AppError(
    //             httpStatus.BAD_REQUEST,
    //             "Can not delete a rented property!",
    //         );
    //     }

    //     await tx.rentalRequest.updateMany({
    //         where: {
    //             propertyId: id,
    //             rentRequestStatus: "PENDING",
    //         },
    //         data: { rentRequestStatus: "REJECTED" },
    //     });

    //     await tx.property.updateMany({
    //         where: { id },
    //         data: { isAvailable: "UNAVAILABLE" },
    //     });
    // });
};
// ================================================================
// A function to show rental requests for all property listings for logged in user in the system
// ================================================================
const rentalRequestsForLandlord = async (landLordId: string) => {
    return await prisma.rentalRequest.findMany({
        where: {
            landLordId,
        },
        include: {
            landLord: { select: { name: true } },
            tenant: { select: { name: true } },
            property: { select: { title: true, isAvailable: true } },
        },
    });
};

// ================================================================
// A function to handle rental requests for  property listings in the system
// ================================================================
const updateRentRequestStatus = async (
    id: string,
    requestStatus: string,
    landLordId: string,
) => {
    if (!["APPROVED", "REJECTED"].includes(requestStatus)) {
        throw new AppError(httpStatus.BAD_REQUEST, "Invalid Status!");
    }

    return await prisma.$transaction(async (tx) => {
        const rentRequest = await tx.rentalRequest.findFirst({
            where: {
                id,
                landLordId,
                rentRequestStatus: "PENDING",
            },
        });

        const isPropertyPending = await tx.property.findFirst({
            where: {
                id: rentRequest?.propertyId,
                isAvailable: "PENDING",
            },
        });

        if (!rentRequest || !isPropertyPending) {
            throw new AppError(
                httpStatus.NOT_FOUND,
                "Rent request not found or unauthorized access!",
            );
        }

        if (requestStatus == "REJECTED") {
            await tx.property.update({
                where: {
                    id: rentRequest?.propertyId,
                },
                data: { isAvailable: "Available" },
            });

            return await tx.rentalRequest.update({
                where: {
                    id,
                },
                data: {
                    rentRequestStatus: "REJECTED",
                },
            });
        }

        if (requestStatus == "APPROVED") {
            await tx.property.update({
                where: {
                    id: rentRequest.propertyId,
                },
                data: { isAvailable: "WAITING" },
            });
            return await tx.rentalRequest.update({
                where: {
                    id,
                },
                data: {
                    rentRequestStatus: "PAYMENT_PENDING",
                },
            });
        }
    });
};

export const landlordService = {
    createProperties,
    updateProperties,
    deleteProperties,
    rentalRequestsForLandlord,
    updateRentRequestStatus,
    getAllPropertiesForUser,
    registerAsLandlord,
};
