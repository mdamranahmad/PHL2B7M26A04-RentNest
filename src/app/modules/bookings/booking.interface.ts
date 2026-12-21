import { BookingsWhereInput } from "../../../../generated/prisma/models";
import { ISearchableQuery } from "../admin/admin.interface";

export interface IBookingRequest extends BookingsWhereInput, ISearchableQuery {}
