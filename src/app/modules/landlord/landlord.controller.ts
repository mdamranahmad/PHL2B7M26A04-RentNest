import { Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync";
import { landlordService } from "./landlord.service";
import { AppError } from "../../middlewares/appError";
import httpStatus from "http-status";
import { sendResponse } from "../../utils/sendResponse";

// ================================================================
// A function to register as landlord into the system
// ================================================================

const registerAsLandlord = catchAsync(async (req: Request, res: Response) => {
    const user = req.user;
    if (!user) {
        throw new AppError(httpStatus.FORBIDDEN, "User not logged in!");
    }
    // const payload = JSON.parse(req.body.data);
    const files = req.files as { [fieldname: string]: Express.Multer.File[] };
    // const idFrontImage = files?.["idFrontImage"]?.[0];
    // const idBackImage = files?.["idBackImage"]?.[0];
    const titleDeeds = files?.["titleDeeds"] ?? [];
    const bufferFiles = {
        // idFrontImage,
        // idBackImage,
        titleDeeds,
    };
    // console.log("req: ", req)
    // console.log(payload, bufferFiles);

    const result = await landlordService.registerAsLandlord(
        // payload,
        bufferFiles,
        user,
    );

    sendResponse(res, {
        success: true,
        statusCode: httpStatus.OK,
        message: "Landlord Application Received",
        data: result,
    });
});
// ================================================================
// A function to get all property listings for user from the system
// ================================================================

const getAllPropertiesForUser = catchAsync(
    async (req: Request, res: Response) => {
        const landlord = req.user;
        const query = req.query;

        if (!landlord) {
            throw new AppError(httpStatus.FORBIDDEN, "User not logged in!");
        }

        const proeprties = await landlordService.getAllPropertiesForUser(
            query,
            landlord,
        );

        sendResponse(res, {
            success: true,
            statusCode: httpStatus.OK,
            message: "Properties Fetched Successfully",
            data: proeprties,
        });
    },
);
// ================================================================
// A function to create property into the system
// ================================================================
const createProperties = catchAsync(async (req: Request, res: Response) => {
    const landlord = req.user;

    if (!landlord) {
        throw new AppError(httpStatus.FORBIDDEN, "Landlord not logged in!");
    }

    const payload = JSON.parse(req.body.data);

    const files = req.files as { [fieldname: string]: Express.Multer.File[] };

    const thumbnail = files?.["thumbnail"]?.[0] ?? null;

    const images = files?.["images"] ?? [];

    const bufferFiles = { thumbnail, images };

    const result = await landlordService.createProperties(
        payload,
        bufferFiles,
        landlord,
    );

    sendResponse(res, {
        success: true,
        statusCode: httpStatus.CREATED,
        message: "Property Created Successfully",
        data: result,
    });
});

// ================================================================
// A function to update property listings into the system
// ================================================================
const updateProperties = catchAsync(async (req: Request, res: Response) => {
    const landlord = req.user;

    if (!landlord) {
        throw new AppError(httpStatus.FORBIDDEN, "User not logged in!");
    }

    const propertyId = req.params.id;

    if (typeof propertyId !== "string") {
        throw new AppError(httpStatus.BAD_REQUEST, "Invalid property id!");
    }

    // Zod validation will be implemented in here for paylod, containing both propertyID and req.body

    const payload = req.body;

    const updatedProperty = await landlordService.updateProperties(
        payload,
        propertyId,
        landlord,
    );

    sendResponse(res, {
        success: true,
        statusCode: httpStatus.OK,
        message: "Property Updated Successfully",
        data: updatedProperty,
    });
});

// ================================================================
// A function to delete property listings into the system
// ================================================================
const deleteProperties = catchAsync(async (req: Request, res: Response) => {
    const landlord = req.user;

    if (!landlord) {
        throw new AppError(httpStatus.FORBIDDEN, "User not logged in!");
    }

    const propertyId = req.params.id;

    if (typeof propertyId !== "string") {
        throw new AppError(httpStatus.BAD_REQUEST, "Invalid property id!");
    }

    // Zod validation will be implemented in here for paylod, containing both propertyID and req.body

    await landlordService.deleteProperties(propertyId, landlord);

    sendResponse(res, {
        success: true,
        statusCode: httpStatus.OK,
        message: "Property Deleted Successfully",
        data: null,
    });
});
// ================================================================
//A function to show rental requests for all property listings for logged in user in the system
// ================================================================
const rentalRequestsForLandlord = catchAsync(
    async (req: Request, res: Response) => {
        const { id } = req.user!;

        const rentalRequests =
            await landlordService.rentalRequestsForLandlord(id);

        sendResponse(res, {
            success: true,
            statusCode: httpStatus.OK,
            message: "Rental request fetched successfully.",
            data: rentalRequests,
        });
    },
);

// ================================================================
// A function to handle rental requests for  property listings in the system
// ================================================================
const updateRentRequestStatus = catchAsync(
    async (req: Request, res: Response) => {
        const landLordId = req.user?.id!;

        const id = req.params?.id as string;

        const { rentRequestStatus } = req.body;

        const updatedRequestStatus =
            await landlordService.updateRentRequestStatus(
                id,
                rentRequestStatus,
                landLordId,
            );

        sendResponse(res, {
            success: true,
            statusCode: httpStatus.OK,
            message: "Rental request updated successfully.",
            data: updatedRequestStatus,
        });
    },
);

export const landlordController = {
    createProperties,
    updateProperties,
    deleteProperties,
    rentalRequestsForLandlord,
    updateRentRequestStatus,
    getAllPropertiesForUser,
    registerAsLandlord,
};
