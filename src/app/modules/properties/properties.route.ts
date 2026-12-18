import { Router } from "express";
import { propertyController } from "./properties.controller";

const router = Router();

router.get("/", propertyController.getAllPropertiesForPublic);
router.get("/:id", propertyController.getPropertyDetails);

export const propertyRoutes = router;
