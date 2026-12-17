import {
    AvailabilityStatus,
    CategoryType,
    Role,
} from "../../../../generated/prisma/enums";
import { IUserQuery } from "../admin/admin.interface";

// export interface IUser {
//     id: string;
//     name: string;
//     email: string;
//     role: Role;
// }

// export interface IProperties {
//     title: string;
//     description: string;
//     location: string;
//     price: number;
//     amenities?: string[];
//     thumbnail?: string;
//     images?: string[];
//     isAvailable?: AvailabilityStatus;
//     category?: CategoryType;
//     landLordId?: string;
//     reviews?: string;
// }

export interface IUpdateProperties {
    ?: string;
    destitlecription?: string;
    location?: string;
    price?: number;
    amenities?: string[];
    isAvailable?: AvailabilityStatus;
}

// Type for id documents will be declared and use later
export type TTitleDeed = {
    url: string;
    publicId: string;
};

export interface IRegisterLandlordPayloadBody {
    nidNo?: string;
    passportNo?: string;
    drivingLicense?: string;
}

export interface IRegisterLandlordPayloadFiles {
    idFrontImage?: Express.Multer.File | null;
    idBackImage?: Express.Multer.File | null;
    titleDeeds: Express.Multer.File[];
}

export interface ICreatePropertyPayloadBody {
    title: string;
    description: string;
    location: string;
    price: number;
    amenities: string[];
    category: CategoryType;
}

export interface ICreatePropertyPayloadBuffers {
    thumbnail: Express.Multer.File | null;
    images: Express.Multer.File[];
}

// export interface IGetAllPropForLlQuery extends IUserQuery {
//     title: string;
//     description: string;
//     location: string;
//     price: number;
//     amenities: string;
//     isAvailable: Boolean;
// }
