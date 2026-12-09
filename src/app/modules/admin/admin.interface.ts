import { Category, User } from "../../../../generated/prisma/client";
import {
    AvailabilityStatus,
    LlRegiAppStatus,
    UserStatus,
} from "../../../../generated/prisma/enums";
import {
    PropertyWhereInput,
    UserApplicationScalarWhereInput,
    UserWhereInput,
} from "../../../../generated/prisma/models";

export interface IUpdateStatus {
    status: UserStatus;
}

export interface IPropertyQuery extends PropertyWhereInput {
    // title?: string;
    // location?: string;
    // price?: string;
    // amenities?: string;
    // isAvailable?: AvailabilityStatus;
    // category?: Category;
    // landLord?: User;
    categoryType?: string;
    searchTerm?: string;
    page?: string;
    limit?: string;
    sortOrder?: string;
    sortBy?: string;
}

export interface IUserQuery extends UserWhereInput {
    searchTerm?: string;
    page?: string;
    limit?: string;
    sortOrder?: string;
    sortBy?: string;
}

export interface ILlAppQuery extends UserApplicationScalarWhereInput {
    searchTerm?: string;
    page?: string;
    limit?: string;
    sortOrder?: string;
    sortBy?: string;
}

export interface IApproveApplicationPayload {
    applicationId: string;
    regiAppStatus: LlRegiAppStatus;
    rejectReason: string;
}
