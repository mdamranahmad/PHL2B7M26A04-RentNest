import { Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync";
import { sendResponse } from "../../utils/sendResponse";
import httpStatus from "http-status";
import { propertyService } from "./properties.service";
import { AppError } from "../../middlewares/appError";

// ================================================================
// A function to fetch all proeprties for the public user from the system
// ================================================================
const getAllPropertiesForPublic = catchAsync(
    async (req: Request, res: Response) => {
        // Implement zod validation for query

        const query = req.query;

        const result = await propertyService.getAllPropertiesForPublic(query);

        sendResponse(res, {
            success: true,
            statusCode: httpStatus.OK,
            message: "Properties retived successfully.",
            data: result,
        });
    },
);

// ================================================================
// A function to fetch details for a property from the system
// ================================================================
const getPropertyDetails = catchAsync(async (req: Request, res: Response) => {
    const propertyId = req.params?.id;

    // Zod validation for propertyId will be implemented
    if (!propertyId || typeof propertyId !== "string") {
        throw new AppError(httpStatus.BAD_REQUEST, "Invalid property id!");
    }

    const propertyDetails =
        await propertyService.getPropertyDetails(propertyId);

    sendResponse(res, {
        success: true,
        statusCode: httpStatus.OK,
        message: "Property Details Fetched Successfully.",
        data: propertyDetails,
    });
});

export const propertyController = {
    getAllPropertiesForPublic,
    getPropertyDetails,
};
