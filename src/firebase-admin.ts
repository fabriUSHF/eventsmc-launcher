import { getAuth } from "firebase/auth";
import { getFunctions } from "firebase/functions";
import { app } from "./firebase";

export const auth = app ? getAuth(app) : null;
export const functions = app ? getFunctions(app) : null;
