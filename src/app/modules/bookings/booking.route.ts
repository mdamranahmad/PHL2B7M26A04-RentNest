import { Router } from "express";
import { auth } from "../../middlewares/auth";
import { Role } from "../../../../generated/prisma/enums";
import { bookingRequestController } from "./booking.controller";

const router = Router();

router.use(auth(Role.ADMIN, Role.LANDLORD, Role.TENANT));

router.post("/", bookingRequestController.submitBookingRequest);
router.get("/", bookingRequestController.getBookingRequestsByUserId);
router.get("/:id", bookingRequestController.getRentalRequestDetails);
router.delete("/:id", bookingRequestController.deleteRentalRequestById);

export const bookingRequestRoutes = router;
