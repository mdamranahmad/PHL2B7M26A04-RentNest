import { Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync";
import { sendResponse } from "../../utils/sendResponse";
import httpStatus from "http-status";
import { propertyService } from "./properties.service";

// ================================================================
// A function to fetch all proeprties for the user from the system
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

const getPropertyDetails = catchAsync(async (req: Request, res: Response) => {
    const id = req.params?.id as string;

    const propertyDetails = await propertyService.getPropertyDetails(id);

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
