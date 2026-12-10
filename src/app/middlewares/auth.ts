import { NextFunction, Request, Response } from "express";
import { catchAsync } from "../utils/catchAsync";
import { AppError } from "./appError";
import httpStatus from "http-status";
import jwt, { JwtPayload } from "jsonwebtoken";
import { jwtUtils } from "../utils/jwt";
import config from "../config";
import { prisma } from "../lib/prisma";
import { Role } from "../../../generated/prisma/enums";

declare global {
    namespace Express {
        interface Request {
            user?: {
                userId: string;
                name: string;
                email: string;
                role: Role;
            };
        }
    }
}

export const auth = (...requiredRoles: Role[]) => {
    return catchAsync(
        async (req: Request, res: Response, next: NextFunction) => {
            // Extract token from request cookies or authorization headers
            const token = req.cookies.accessToken
                ? req.cookies.accessToken
                : req.headers.authorization?.startsWith("Bearer ")
                  ? req.headers.authorization.split(" ")[1]
                  : req.headers.authorization;

            if (!token) {
                throw new AppError(
                    httpStatus.UNAUTHORIZED,
                    "Authentication Required. Please log in to access this resource",
                );
            }

            // Verify and decode the token payload
            const varifiedToken = jwtUtils.tokenVerification(
                token,
                config.jwt_secret_key,
            );

            // console.log(varifiedToken);

            const { id, name, email, role } = varifiedToken as JwtPayload;

            // console.log("Required Roles: ", requiredRoles);

            if (requiredRoles.length && !requiredRoles.includes(role)) {
                throw new AppError(
                    httpStatus.FORBIDDEN,
                    "Access denied. You do not have the required role to perform this action.",
                );
            }

            const user = await prisma.user.findUnique({
                where: { id, name, email, role },
            });

            if (!user) {
                throw new AppError(httpStatus.FORBIDDEN, "User not logged in!");
            }

            if (user.status === "BANNED") {
                throw new AppError(
                    httpStatus.FORBIDDEN,
                    "User Account Suspended",
                );
            }

            req.user = {
                userId: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
            };
            next();
        },
    );
};
