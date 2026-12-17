import { Router } from "express";
import { auth } from "../../middlewares/auth";
import { Role } from "../../../../generated/prisma/enums";
import { landlordController } from "./landlord.controller";
import { upload } from "../../lib/multer";

const router = Router();

// Implementation of auth middleware to ensure only user with admin/landlord role have access to module routes
// router.use(auth(Role.ADMIN, Role.LANDLORD, Role.TENANT));
router.use(auth(Role.LANDLORD));

router.post(
    "/apply",
    upload.fields([
        // {name: "idFrontImage", maxCount: 1},
        // {name: "idBackImage", maxCount: 1},
        { name: "titleDeeds", maxCount: 10 },
    ]),
    landlordController.registerAsLandlord,
);
router.get("/properties", landlordController.getAllPropertiesForUser);
router.post(
    "/properties",
    upload.fields([
        { name: "thumbnail", maxCount: 1 },
        { name: "images", maxCount: 3 },
    ]),
    landlordController.createProperties,
);
router.patch("/properties/:id", landlordController.updateProperties);
router.delete("/properties/:id", landlordController.deleteProperties);
router.get("/requests", landlordController.rentalRequestsForLandlord);
router.patch("/requests/:id", landlordController.updateRentRequestStatus);

export const landlordRoutes = router;
