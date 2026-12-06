import { LlRegiStatus, Role } from "../../../generated/prisma/enums";
import config from "../config";
import { prisma } from "../lib/prisma";
import { AppError } from "../middlewares/appError";
import httpStatus from "http-status";
import bcrypt from "bcrypt";

// ================================================================
// Seed admin into the system
// ================================================================
export const seedAdmin = async () => {
    try {
        const isAdminExists = await prisma.user.findFirst({
            where: { email: config.admin_email },
        });

        if (isAdminExists) {
            console.log("Admin Already Exists!");
            return;
        }

        const name = config.admin_name;
        const email = config.admin_email;
        const password = config.admin_password;

        if (!name || !email || !password) {
            throw new AppError(
                httpStatus.BAD_REQUEST,
                "Admin name/ email/ password not found!",
            );
        }

        const hashedPassword = await bcrypt.hash(
            password,
            Number(config.bcrypt_salt_rounds),
        );

        const admin = await prisma.user.create({
            data: {
                name,
                email,
                passwordHash: hashedPassword,
                role: Role.ADMIN,
                emailVerified: true,
                needPasswordChange: false,
            },
            omit: { passwordHash: true },
        });

        console.log("Admin Created: ", admin);
    } catch (error) {
        console.log("Error Seeding Admin: ", error);
        await prisma.user.delete({
            where: { email: config.admin_email },
        });
    }
};

// ================================================================
// Seed test landlord into the system
// ================================================================
export const seedLandlord = async () => {
    try {
        const isLandlordExists = await prisma.user.findFirst({
            where: { email: config.landlord_email },
        });

        if (isLandlordExists) {
            console.log("Test Landlord Already Exists!");
            return;
        }

        const name = config.landlord_name;
        const email = config.landlord_email;
        const password = config.landlord_password;

        if (!name || !email || !password) {
            throw new AppError(
                httpStatus.BAD_REQUEST,
                "Landlord name/ email/ password not found!",
            );
        }

        const hashedPassword = await bcrypt.hash(
            password,
            Number(config.bcrypt_salt_rounds),
        );

        const landlord = await prisma.user.create({
            data: {
                name,
                email,
                passwordHash: hashedPassword,
                role: Role.LANDLORD,
                emailVerified: true,
                needPasswordChange: false,
                landLord: {
                    create: {
                        name,
                        email,
                        registrationStatus: LlRegiStatus.APPROVED,
                    },
                },
            },
            omit: { passwordHash: true },
        });

        console.log("Landlord Created: ", landlord);
    } catch (error) {
        console.log("Error Seeding Landlord: ", error);
        await prisma.user.delete({
            where: { email: config.landlord_email },
        });
    }
};

// ================================================================
// Seed test tenant into the system
// ================================================================
export const seedTenant = async () => {
    try {
        const isTenantExists = await prisma.user.findFirst({
            where: { email: config.tenant_email },
        });

        if (isTenantExists) {
            console.log("Test Tenant Already Exists!");
            return;
        }

        const name = config.tenant_name;
        const email = config.tenant_email;
        const password = config.tenant_password;

        if (!name || !email || !password) {
            throw new AppError(
                httpStatus.BAD_REQUEST,
                "Tenant name/ email/ password not found!",
            );
        }

        const hashedPassword = await bcrypt.hash(
            password,
            Number(config.bcrypt_salt_rounds),
        );

        const tenant = await prisma.user.create({
            data: {
                name,
                email,
                passwordHash: hashedPassword,
                role: Role.TENANT,
                emailVerified: true,
                needPasswordChange: false,
                tenant: {
                    create: {
                        name,
                        email,
                    },
                },
            },
            omit: { passwordHash: true },
        });

        console.log("Tenant Created: ", tenant);
    } catch (error) {
        console.log("Error Seeding Tenant: ", error);
        await prisma.user.delete({
            where: { email: config.tenant_email },
        });
    }
};
