import express from 'express' ;
import { checkAuth, login, logout, signup, updateProfile } from '../controllers/auth.controller.js';
import {protectRoute} from '../middlewares/auth.middleware.js'

const router = express.Router() ;

router.post("/signup" , signup);
router.post("/login" , login);
router.post("/logout" , logout);
// Protect /check: checkAuth returns req.user, which is only populated by protectRoute
router.get("/check", protectRoute, checkAuth);

router.put("/update-profile" ,protectRoute, updateProfile)

export default router ;