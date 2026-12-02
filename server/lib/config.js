"use strict";
// Réglages lus dans l'environnement, et chemins des données.
const path = require("path");

const ROOT = process.env.DATAROOT || "/data";
const RUNS = path.join(ROOT, "runs");
const OWNERS = path.join(ROOT, "owners");         // profils clients : owners/<owner>/{profile.json,run-config.json,profile.md,subject.md}
const ANN  = path.join(ROOT, "annotations.json");
// Silo de la pipeline : le wizard POSE le profil, la pipeline le LIT au même endroit.
// Sans ce montage, le profil ne sort pas du wizard et la run part sur un profil périmé.
const SILO = process.env.SILO || "";
const SILO_UID = Number(process.env.SILO_UID || 1000), SILO_GID = Number(process.env.SILO_GID || 1000);
const PUB  = process.env.PUB || path.join(__dirname, "..", "public");
const PORT = process.env.PORT || 8080;
const SITE_NAME = process.env.SITE_NAME || "Constellation";

module.exports = { ANN, OWNERS, PORT, PUB, ROOT, RUNS, SILO, SILO_GID, SILO_UID, SITE_NAME };
