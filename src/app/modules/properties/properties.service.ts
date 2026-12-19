import { PropertyWhereInput } from "../../../../generated/prisma/models";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../middlewares/appError";
import { IPropertyQuery } from "../admin/admin.interface";
import httpStatus from "http-status";

// ================================================================
// A function to fetch all proeprties for the public user from the system
// ================================================================
const getAllPropertiesForPublic = async (query: IPropertyQuery) => {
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

    // Implement ammenities search option
    // implement search option for price range

    // Default condition
    andCondition.push({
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
// A function to fetch details for a property from the system
// ================================================================

const getPropertyDetails = async (propertyId: string) => {
    const isPropertyExists = await prisma.property.findUnique({
        where: {
            id: propertyId,
        },
        include: {
            landLord: {
                select: {
                    name: true,
                },
            },
            category: true,
            reviews: {
                select: {
                    rating: true,
                    reviewer: true,
                    comment: true,
                    createdAt: true,
                },
            },
        },
    });

    if (!isPropertyExists || isPropertyExists.isDeleted) {
        throw new AppError(httpStatus.NOT_FOUND, "Product Not Found!");
    }

    return isPropertyExists;
};

export const propertyService = {
    getAllPropertiesForPublic,
    getPropertyDetails,
};
