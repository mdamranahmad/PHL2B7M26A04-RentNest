import {
    AvailabilityStatus,
    CategoryType,
    LlRegiAppStatus,
    LlRegiStatus,
    Role,
    UserStatus,
} from "../../../../generated/prisma/enums";
import { prisma } from "../../lib/prisma";
import {
    IApproveApplicationPayload,
    ILlAppQuery,
    IPropertyQuery,
    IUpdateStatus,
    IUserQuery,
} from "./admin.interface";
import {
    PropertyWhereInput,
    UserApplicationScalarWhereInput,
    UserWhereInput,
} from "../../../../generated/prisma/models";
import { IUser } from "../auth/auth.interface";
import { AppError } from "../../middlewares/appError";
import httpStatus from "http-status";
import path from "node:path";
import { transporter } from "../../lib/nodemailer";
import ejs from "ejs";
import config from "../../config";

// ================================================================
// A function to get all pending application
// ================================================================
const getPendingApplications = async (query: ILlAppQuery) => {
    const limit = query.limit ? Number(query.limit) : 10;
    const page = query.page ? Number(query.page) : 1;
    const skip = (page - 1) * limit;
    const sortBy = query.sortBy ? query.sortBy : "createdAt";
    const sortOrder = query.sortOrder ? query.sortOrder : "desc";

    const andConditions: UserApplicationScalarWhereInput[] = [];

    if (query.searchTerm && typeof query.searchTerm === "string") {
        andConditions.push({
            OR: [
                {
                    name: {
                        contains: query.searchTerm,
                        mode: "insensitive",
                    },
                },
                {
                    email: {
                        contains: query.searchTerm,
                        mode: "insensitive",
                    },
                },
                {
                    trackingId: {
                        contains: query.searchTerm,
                        mode: "insensitive",
                    },
                },
                {
                    reviewedBy: {
                        contains: query.searchTerm,
                        mode: "insensitive",
                    },
                },
            ],
        });
    }

    if (query.regiAppStatus) {
        andConditions.push({
            regiAppStatus: query.regiAppStatus as LlRegiAppStatus,
        });
    }

    andConditions.push({
        isDeleted: false,
    });

    const allLlApp = await prisma.userApplication.findMany({
        where: { AND: andConditions.length > 0 ? andConditions : undefined },
        take: limit,
        skip,

        orderBy: {
            [sortBy]: sortOrder,
        },

        include: {
            user: {
                omit: {
                    passwordHash: true,
                },
            },
        },
    });

    const totalAppCount = await prisma.userApplication.count({
        where: { AND: andConditions },
    });

    return {
        applications: allLlApp,
        meta: {
            page,
            limit,
            total: totalAppCount,
            totalPages: Math.ceil(totalAppCount / limit),
        },
    };
};

// ================================================================
// A function to approve user application to be a registered landlord
// ================================================================
const approveApplication = async (
    payload: IApproveApplicationPayload,
    reviewer: IUser,
) => {
    const { applicationId, regiAppStatus, rejectReason } = payload;

    const isApplicationExists = await prisma.userApplication.findUnique({
        where: { id: applicationId },
        include: { user: { omit: { passwordHash: true } } },
    });

    if (!isApplicationExists) {
        throw new AppError(httpStatus.NOT_FOUND, "Application not found!");
    }

    if (isApplicationExists.isDeleted) {
        throw new AppError(httpStatus.BAD_REQUEST, "Application Deleted!");
    }

    if (
        isApplicationExists.regiAppStatus !==
        LlRegiAppStatus.PENDING_VERIFICATION
    ) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Application is not pending!",
        );
    }

    if (isApplicationExists.user.isDeleted) {
        throw new AppError(httpStatus.BAD_REQUEST, "User is deleted!");
    }

    if (!isApplicationExists.user.emailVerified) {
        throw new AppError(httpStatus.BAD_REQUEST, "User email not varified!");
    }

    if (isApplicationExists.user.role === Role.LANDLORD) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "User is already registered as landlord!",
        );
    }

    if (regiAppStatus === LlRegiAppStatus.REJECTED && !rejectReason) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Rejection reason is required to reject an application!",
        );
    }

    const reviewedApplication = await prisma.userApplication.update({
        where: { id: applicationId },
        data: {
            regiAppStatus,
            rejectReason:
                regiAppStatus === LlRegiAppStatus.REJECTED
                    ? rejectReason
                    : null,
            reviewedBy: reviewer.name,
            reviewerId: reviewer.userId,
            reviewedAt: new Date(),
            ...(regiAppStatus === LlRegiAppStatus.APPROVED && {
                user: {
                    update: {
                        role: Role.LANDLORD,
                        landLord: {
                            create: {
                                name: isApplicationExists.name,
                                email: isApplicationExists.email,
                                registrationStatus: LlRegiStatus.APPROVED,
                            },
                        },
                    },
                },
            }),
        },
    });

    const templatePath = path.join(
        process.cwd(),
        "src/app/templates/application-reviewed.ejs",
    );

    const templateData = {
        appName: "RentNest",
        applicationId: reviewedApplication.trackingId,
        name: reviewedApplication.name,
        status: reviewedApplication.regiAppStatus,
        rejectionReason: reviewedApplication.rejectReason,
        supportEmail: "suppert@rentnest.com",
    };

    const html = await ejs.renderFile(templatePath, templateData);

    await transporter.sendMail({
        from: config.email_sender,
        to: reviewedApplication.email,
        subject: "Your application has been reviewed.",
        html,
    });

    return reviewedApplication;
};

// ================================================================
// A function to get all users profile from the system
// ================================================================
const getAllUsers = async (query: IUserQuery) => {
    const limit = query.limit ? Number(query.limit) : 10;
    const page = query.page ? Number(query.page) : 1;
    const skip = (page - 1) * limit;
    const sortBy = query.sortBy ? query.sortBy : "createdAt";
    const sortOrder = query.sortOrder ? query.sortOrder : "desc";

    const searchConditions: UserWhereInput[] = [];

    if (query.searchTerm && typeof query.searchTerm === "string") {
        const upperSearchTerm = query.searchTerm.toUpperCase();
        const isValidRoleEnum = Object.values(Role).includes(
            upperSearchTerm as Role,
        );
        const isValidUserStatusEnum = Object.values(UserStatus).includes(
            upperSearchTerm as UserStatus,
        );

        searchConditions.push(
            {
                name: { contains: query.searchTerm, mode: "insensitive" },
            },
            {
                email: { contains: query.searchTerm, mode: "insensitive" },
            },
            {
                id: { contains: query.searchTerm, mode: "insensitive" },
            },
            { contactNo: { contains: query.searchTerm } },
        );

        if (isValidRoleEnum) {
            searchConditions.push({
                role: upperSearchTerm as Role,
            });
        }

        if (isValidUserStatusEnum) {
            searchConditions.push({
                status: upperSearchTerm as UserStatus,
            });
        }
    }

    const andCondition: UserWhereInput[] = [];

    if (searchConditions.length > 0) {
        andCondition.push({ OR: searchConditions });
    }

    if (query.name) {
        andCondition.push({
            name: {
                contains: query.name as string,

                mode: "insensitive",
            },
        });
    }

    if (query.role) {
        andCondition.push({
            role: {
                equals: query.role as Role,
            },
        });
    }

    if (query.email) {
        andCondition.push({
            email: {
                contains: query.email as string,

                mode: "insensitive",
            },
        });
    }

    if (query.status) {
        andCondition.push({
            status: {
                equals: query.status as UserStatus,
            },
        });
    }

    const whereConditions: UserWhereInput =
        andCondition.length > 0 ? { AND: andCondition } : {};

    const total = await prisma.user.count({
        where: whereConditions,
    });

    const result = await prisma.user.findMany({
        where: whereConditions,
        skip,
        take: limit,
        orderBy: {
            [sortBy]: sortOrder,
        },
        omit: { passwordHash: true },
        include: {
            properties: {
                select: { title: true, description: true, location: true },
            },
        },
    });

    return {
        meta: {
            page,
            limit,
            total,
            totalPage: Math.ceil(total / limit),
        },
        users: result,
    };
};

// ================================================================
// A function to update userStatus for specific user in the system
// ================================================================
const updateUserStatus = async (payload: IUpdateStatus, userId: string) => {
    const { status } = payload;

    return await prisma.user.update({
        where: { id: userId },
        data: { status },
    });
};

// ================================================================
// A function to get all properties from the system
// ================================================================
const getAllProperties = async (query: IPropertyQuery) => {
    const limit = query.limit ? Number(query.limit) : 10;
    const page = query.page ? Number(query.page) : 1;
    const sortBy = query.sortBy ? query.sortBy : "createdAt";
    const sortOrder = query.sortOrder ? query.sortOrder : "desc";

    const skip = (page - 1) * limit;
    const searchUpper = query.searchTerm ? query.searchTerm.toUpperCase() : "";
    const isCategoryEnum = Object.values(CategoryType).includes(
        searchUpper as CategoryType,
    );

    const whereConditions: PropertyWhereInput = {
        AND: [
            query.searchTerm
                ? {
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
                          ...(isCategoryEnum
                              ? [
                                    {
                                        category: {
                                            categoryType: {
                                                equals: searchUpper as CategoryType,
                                            },
                                        },
                                    },
                                ]
                              : []),
                      ],
                  }
                : {},
            // Title Filtering
            query.title
                ? {
                      title: {
                          contains: query.title as string,
                          mode: "insensitive",
                      },
                  }
                : {},

            // Description filtering
            query.description ? { description: query.description } : {},

            // Amenities Filtering
            query.amenities
                ? {
                      amenities: {
                          has: query.amenities as string,
                          //   mode: "insensitive",
                      },
                  }
                : {},

            // Category Filtering
            query.category || query.categoryType
                ? {
                      category: {
                          categoryType: {
                              equals: (
                                  (query.category ||
                                      query.categoryType) as string
                              )?.toUpperCase() as CategoryType,
                          },
                      },
                  }
                : {},

            // Availability Filtering
            query.isAvailable
                ? { isAvailable: query.isAvailable as AvailabilityStatus }
                : {},

            // Filtering by Landlord
            query.landLord ? { landLord: query.landLord } : {},

            // Location Filtering
            query.location
                ? {
                      location: {
                          contains: query.location as string,
                          mode: "insensitive",
                      },
                  }
                : {},

            // Filterig By Price
            query.price ? { price: query.price } : {},
        ],
    };

    const total = await prisma.property.count({
        where: whereConditions,
    });
    const results = await prisma.property.findMany({
        // Implement Query
        where: whereConditions,
        take: limit,
        skip,
        orderBy: {
            [sortBy]: sortOrder,
        },
        include: {
            category: { select: { categoryType: true } },
            landLord: { select: { name: true } },
            _count: { select: { rentalRequests: true, reviews: true } },
            rentalRequests: {
                select: {
                    rentRequestStatus: true,
                    tenant: { select: { name: true } },
                },
            },
            reviews: { select: { id: true, rating: true, comment: true } },
        },
    });

    return {
        metadata: {
            page,
            limit,
            total,
            totalPage: Math.ceil(total / limit),
        },
        properties: results,
    };
};

// ================================================================
// A function to get all rental requests from the system
// ================================================================
const getAllRentalRequests = async () => {
    return await prisma.rentalRequest.findMany({
        include: {
            property: {
                select: { title: true, description: true, location: true },
            },
            landLord: { select: { name: true, profilePhoto: true } },
            tenant: { select: { name: true, profilePhoto: true } },
        },
    });
};

export const adminService = {
    getPendingApplications,
    approveApplication,
    getAllUsers,
    updateUserStatus,
    getAllProperties,
    getAllRentalRequests,
};
