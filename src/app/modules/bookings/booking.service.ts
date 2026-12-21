import {
    AvailabilityStatus,
    BookingStatus,
    LlRegiStatus,
    Role,
} from "../../../../generated/prisma/enums";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../middlewares/appError";
import httpStatus from "http-status";
import { IBookingRequest, IRentalRequest } from "./booking.interface";
import { IUser } from "../auth/auth.interface";
import { BookingsWhereInput } from "../../../../generated/prisma/models";

// ================================================================
// A function to submit a rental requests for  property listings in the system
// ================================================================
const submitBookingRequest = async (propertyId: string, tenant: IUser) => {
    const isPropertyExists = await prisma.property.findUnique({
        where: { id: propertyId },
        select: {
            id: true,
            isDeleted: true,
            isAvailable: true,
            landLord: {
                select: {
                    id: true,
                    isDeleted: true,
                    registrationStatus: true,
                    user: {
                        select: {
                            emailVerified: true,
                            isDeleted: true,
                        },
                    },
                },
            },
        },
    });

    if (
        !isPropertyExists ||
        isPropertyExists.isDeleted ||
        isPropertyExists.landLord.isDeleted ||
        isPropertyExists.landLord.user.isDeleted
    ) {
        throw new AppError(httpStatus.NOT_FOUND, "Property not found!");
    }

    if (
        isPropertyExists.isAvailable !== AvailabilityStatus.Available ||
        isPropertyExists.landLord.registrationStatus !==
            LlRegiStatus.APPROVED ||
        !isPropertyExists.landLord.user.emailVerified
    ) {
        throw new AppError(httpStatus.BAD_REQUEST, "Property not available!");
    }

    const isUserExists = await prisma.user.findUnique({
        where: {
            id: tenant.userId,
        },
        select: {
            emailVerified: true,
            isDeleted: true,
            role: true,
            tenant: {
                select: {
                    id: true,
                    isDeleted: true,
                },
            },
        },
    });

    if (
        !isUserExists ||
        isUserExists.isDeleted ||
        isUserExists.tenant?.isDeleted
    ) {
        throw new AppError(httpStatus.NOT_FOUND, "User not found!");
    }

    if (!isUserExists.emailVerified) {
        throw new AppError(httpStatus.BAD_REQUEST, "Email not varified!");
    }

    if (!isUserExists.tenant) {
        throw new AppError(httpStatus.BAD_REQUEST, "User is not a tenant!");
    }

    const tenantId = isUserExists.tenant.id;

    // Implement Idempotency Later

    return await prisma.$transaction(async (tx) => {
        await tx.property.update({
            where: { id: propertyId },
            data: { isAvailable: "PENDING" },
        });

        return await tx.bookings.create({
            data: {
                propertyId: isPropertyExists.id,
                bookingStatus: BookingStatus.PENDING,
                tenantId,
                landLordId: isPropertyExists.landLord.id,
            },
        });
    });
};

// ================================================================
// A function to get all rental requests for a tenant in the system
// ================================================================

const getBookingRequestsByUserId = async (
    tenant: IUser,
    query: IBookingRequest,
) => {
    const isTenantExists = await prisma.tenant.findUnique({
        where: { userId: tenant.userId },
        include: {
            user: {
                select: { emailVerified: true, isDeleted: true },
            },
        },
    });

    if (
        !isTenantExists ||
        isTenantExists.isDeleted ||
        isTenantExists.user.isDeleted
    ) {
        throw new AppError(httpStatus.NOT_FOUND, "Tenant not found!");
    }

    if (!isTenantExists.user.emailVerified) {
        throw new AppError(httpStatus.BAD_REQUEST, "Email not varified!");
    }

    const limit = query.limit ? Number(query.limit) : 10;
    const page = query.page ? Number(query.page) : 1;
    const skip = (page - 1) * limit;
    const sortBy = query.sortBy ? query.sortBy : "createdAt";
    const sortOrder = query.sortOrder ? query.sortOrder : "desc";

    // let roleCondition: RentalRequestWhereInput = {};

    // if (role === Role.LANDLORD) {
    //     roleCondition = { landLordId: userId };
    // } else if (role === Role.TENANT) {
    //     roleCondition = { tenantId: userId };
    // }

    const andCondition: BookingsWhereInput[] = [];

    if (query.searchTerm && typeof query.searchTerm === "string") {
        andCondition.push(
            {
                landLord: {
                    name: { contains: query.searchTerm, mode: "insensitive" },
                },
            },
            {
                property: {
                    title: { contains: query.searchTerm, mode: "insensitive" },
                    location: {
                        contains: query.searchTerm,
                        mode: "insensitive",
                    },
                    description: {
                        contains: query.searchTerm,
                        mode: "insensitive",
                    },
                    // amenities: { contains: query.searchTerm, mode: "insensitive" }, will be implemented
                },
            },
        );
    }

    if (query.bookingStatus) {
        andCondition.push({ bookingStatus: query.bookingStatus });
    }

    // default filter
    andCondition.push({ isDeleted: false });

    // const searchCondition: RentalRequestWhereInput[] = [];

    // if (query.searchTerm && typeof query.searchTerm === "string") {
    //     const upperSearchTerm = query.searchTerm.toUpperCase();
    //     const isValidRentRequestEnum = Object.values(BookingStatus).includes(
    //         upperSearchTerm as BookingStatus,
    //     );

    //     searchCondition.push(
    //         {
    //             landLord: {
    //                 name: { contains: query.searchTerm, mode: "insensitive" },
    //             },
    //         },
    //         {
    //             tenant: {
    //                 name: { contains: query.searchTerm, mode: "insensitive" },
    //             },
    //         },
    //         {
    //             property: {
    //                 title: { contains: query.searchTerm, mode: "insensitive" },
    //             },
    //         },
    //     );

    //     if (isValidRentRequestEnum) {
    //         searchCondition.push({
    //             rentRequestStatus: upperSearchTerm as BookingStatus,
    //         });
    //     }
    // }

    // const filterConditions: RentalRequestWhereInput[] = [];

    // if (query.rentRequestStatus) {
    //     filterConditions.push({
    //         rentRequestStatus: (
    //             query.rentRequestStatus as string
    //         ).toUpperCase() as RentRequestStatus,
    //     });
    // }

    // const whereConditions: RentalRequestWhereInput = {
    //     AND: [
    //         roleCondition,
    //         ...filterConditions,
    //         ...(searchCondition.length > 0 ? [{ OR: searchCondition }] : []),
    //     ],
    // };

    const result = await prisma.bookings.findMany({
        where: { AND: andCondition.length > 0 ? andCondition : [] },
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
            landLord: { select: { id: true, name: true, email: true } },
            tenant: { select: { id: true, name: true, email: true } },
            property: { select: { title: true, location: true, price: true } },
            payments: { select: { status: true } },
        },
    });

    const total = await prisma.bookings.count({
        where: { AND: andCondition },
    });

    return {
        Bookings: result,
        meta: {
            page,
            limit,
            total,
            totalPage: Math.ceil(total / limit),
        },
    };
};
// ================================================================
// A function to get details of a rental request by rental request id in the system
// ================================================================

const getRentalRequestDetails = async (
    id: string,
    requesterId: string,
    role: Role,
) => {
    const rentalRequest = await prisma.rentalRequest.findUniqueOrThrow({
        where: { id },
    });

    const isAuthorized =
        role === Role.ADMIN ||
        rentalRequest.tenantId === requesterId ||
        rentalRequest.landLordId === requesterId;

    if (!isAuthorized) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "You do not have permission to view this rental record.",
        );
    }

    return rentalRequest;
};

// ================================================================
// A function to delete a booking request by rental request id from the system
// ================================================================

const deleteRentalRequestById = async (id: string, tenantId: string) => {
    const isTheTenant = await prisma.rentalRequest.findUniqueOrThrow({
        where: { id },
    });

    if (isTheTenant.tenantId !== tenantId) {
        throw new AppError(
            httpStatus.FORBIDDEN,
            "You can only cancel or delete your own rental requests.",
        );
    }

    return await prisma.$transaction(async (tx) => {
        await tx.property.update({
            where: { id: isTheTenant.propertyId },
            data: { isAvailable: "Available" },
        });

        await tx.rentalRequest.delete({ where: { id } });

        return null;
    });
};

export const bookingRequestServices = {
    submitBookingRequest,
    getBookingRequestsByUserId,
    getRentalRequestDetails,
    deleteRentalRequestById,
};
