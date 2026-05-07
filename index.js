const axios = require('axios');
const express = require('express');
const { log } = require('node:console');
const app = express();
app.use(express.json());

const API_URL = "https://speedship.staging-wwex.com/svc/shopFlow";

const token = "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCIsImtpZCI6Ik1EVTBSRUU0TmpFMU5ERTBORUkwTTBGRE5qUXlOemt3TmpSR05VVkZSREpFUlRJM01FUXpPQSJ9.eyJodHRwczovL3NwZWVkc2hpcC53d2V4LmNvbS9wcmltYXJ5Um9sZSI6IkN1c3RvbWVyX0FQSV9NMk0iLCJodHRwczovL3NwZWVkc2hpcC53d2V4LmNvbS9wcmltYXJ5TmFtZXNwYWNlIjoic3Mud3dleC5jdXN0b21lci5XMDAwOTA3MTU2IiwiaHR0cHM6Ly9zcGVlZHNoaXAud3dleC5jb20vc3NVc2VySWQiOiI4aDk0VENwME42ZmcwOWlwUDN5eUptZlBQdjVsMW1DRCIsImh0dHBzOi8vc3BlZWRzaGlwLnd3ZXguY29tL2FwcFR5cGUiOiJNMk0iLCJodHRwczovL3NwZWVkc2hpcC53d2V4LmNvbS9hcHBEb21haW4iOiJXV0VYIiwiaHR0cHM6Ly9zcGVlZHNoaXAud3dleC5jb20vZG9tYWluIjoid3dleCIsImh0dHBzOi8vc3BlZWRzaGlwLnd3ZXguY29tL2FwaVBsYW4iOiJzbWFsbCIsImh0dHBzOi8vc3BlZWRzaGlwLnd3ZXguY29tL2VtYWlsIjoiOGg5NFRDcDBONmZnMDlpcFAzeXlKbWZQUHY1bDFtQ0QiLCJpc3MiOiJodHRwczovL2F1dGguc3RhZ2luZy13d2V4LmNvbS8iLCJzdWIiOiI4aDk0VENwME42ZmcwOWlwUDN5eUptZlBQdjVsMW1DREBjbGllbnRzIiwiYXVkIjoic3RhZ2luZy13d2V4LWFwaWciLCJpYXQiOjE3NzgxMzU3OTEsImV4cCI6MTc3ODIyMjE5MSwiZ3R5IjoiY2xpZW50LWNyZWRlbnRpYWxzIiwiYXpwIjoiOGg5NFRDcDBONmZnMDlpcFAzeXlKbWZQUHY1bDFtQ0QifQ.JfhT5lyPLx0kMY37-VFzDVpFfPjfGkfLxnrB9OZsX_G7VPcWbYvJ79mwiU_ghmIyxy_zdMBRHerbC9pnyp9PhvSMiHBDHlak6kadezYA-p7HQwZG_v5IeuwFmNsBYHKzizTRxEu98uaQhonSMfbXPjzP0Wxjqo7vYK9pOP7q6J0h3uMCgSJnA_VsCFKC_NNi825jbKuYFjvEpdfWl-eNySfc3DG7L9R-1sEEeqQjXtDMBzag00x6PqnbZQJGX3Xm6dMGa3Y8o823bqP_JXF5moE15YF7FeWms1EbPCuBNw_QkztLbGOyQOdl3_RWgbPLf7vyh41MWWyNRImzCc7IIA";

// TSA-approved carriers — matched case-insensitively against WWEX preferredName
const TSA_APPROVED_CARRIERS = [
    "forward air",
    "tax air",
    "southeastern freight lines",
    "estes express lines",
    "a. duie pyle",
    "a duie pyle",
    "pace motor lines",
    "aaa cooper",
    "moran transportation",
    "mobile air transport",
    "peninsula truck lines",
];

function isTsaApproved(carrierName) {
    const name = (carrierName || "").toLowerCase();
    return TSA_APPROVED_CARRIERS.some(c => name.includes(c) || c.includes(name));
}

// Accessorial codes → WWEX shipment-level boolean flags
const ACCESSORIAL_MAP = {
    LFO: "liftgatePickupFlag",
    RSO: "residentialPickupFlag",
    CTO: "constructionSitePickupFlag",
    LFD: "liftgateDeliveryFlag",
    RSD: "residentialDeliveryFlag",
    CTD: "constructionSiteDeliveryFlag",
    ARD: "appointmentDeliveryFlag",
};

// Default hazmat details — override once caller provides specifics
const DEFAULT_HAZMAT_INFO = {
    hazIdType: "UN",
    hazIdentificationNbr: "1234",
    hazProperShippingName: "Flammable Liquid",
    hazClassType: "3",
    hazPackingGroupType: "PGII",
    hazEmergencyPhoneNbr: "1234567890",
    hazEmergencyName: "Emergency Contact",
    hazPlacardRequiredFlag: false,
    hazAdditionalDetails: "Handle with care"
};

function buildShipmentDate() {
    const d = new Date();
    d.setDate(d.getDate() + 20);
    return d.toISOString().slice(0, 10) + " 11:01:00";
}

function toLbs(value, unit) {
    if (!unit) return value;
    const u = unit.toLowerCase().trim();
    if (u === 'kg' || u === 'kgs' || u === 'kilogram' || u === 'kilograms') {
        return Math.round(value * 2.20462 * 100) / 100;
    }
    return value; // already lbs
}

function toInches(value, unit) {
    if (!unit) return value;
    const u = unit.toLowerCase().trim();
    let result = value;
    if (u === 'ft' || u === 'feet' || u === 'foot') result = value * 12;
    else if (u === 'm'  || u === 'meter' || u === 'meters' || u === 'metre' || u === 'metres') result = value * 39.3701;
    else if (u === 'cm' || u === 'centimeter' || u === 'centimeters') result = value * 0.393701;
    return Math.round(result * 100) / 100;
}

// For "Total Gross Weight" / is_totalgrossweight: body.totalWeight (lbs) is the grand total across
// ALL dims — distributed evenly by total qty. For "Total": dim.Weight is the combined total for
// that dim's units. For "Per Unit": dim.Weight is per individual unit.
// All weights are converted to LB before returning.
function resolveWeight(dim, body, grossWeightPerUnit) {
    if (body.is_totalgrossweight || dim.weight_type === "Total Gross Weight") {
        return { unitWeight: grossWeightPerUnit };
    }
    const weightInLbs = toLbs(dim.Weight, dim.unit_of_weight);
    if (dim.weight_type === "Total") {
        return { unitWeight: weightInLbs / dim.Qty };
    }
    // "Per Unit" (default)
    return { unitWeight: weightInLbs };
}

function buildPayload(body) {
    const {
        originZipCode, originCity, originState,
        destZipCode, destCity, destState,
        dims = [],
        accessorials = [],
    } = body;

    const accessorialFlags = {};
    for (const code of accessorials) {
        const field = ACCESSORIAL_MAP[code];
        if (field) accessorialFlags[field] = true;
    }

    const isGrossWeight = body.is_totalgrossweight ||
        dims.some(d => d.weight_type === "Total Gross Weight");

    // For gross weight: body.totalWeight is the grand total — convert to LB, distribute by total qty
    const totalQty = dims.reduce((sum, d) => sum + d.Qty, 0);
    const grossTotalLbs = isGrossWeight
        ? toLbs(parseFloat(body.totalWeight), dims[0]?.unit_of_weight)
        : 0;
    const grossWeightPerUnit = isGrossWeight ? grossTotalLbs / totalQty : 0;

    // For non-gross types, derive total from dims (converted to LB); for gross use grossTotalLbs
    const wwexTotalWeight = isGrossWeight
        ? grossTotalLbs
        : dims.reduce((sum, dim) => {
            const wLbs = toLbs(dim.Weight, dim.unit_of_weight);
            if (dim.weight_type === "Total") return sum + wLbs;
            return sum + wLbs * dim.Qty;
        }, 0);

    const handlingUnitList = dims.map(dim => {
        const isHazmat = dim.Hazmat === true;
        const { unitWeight } = resolveWeight(dim, body, grossWeightPerUnit);

        const L = toInches(dim.Length, dim.unit_of_measurement);
        const W = toInches(dim.Width,  dim.unit_of_measurement);
        const H = toInches(dim.Height, dim.unit_of_measurement);

        const shippedItem = {
            commodityClass: "50",
            commodityDescription: isHazmat ? "Hazardous Material" : "General Freight",
            isHazMat: isHazmat,
            weight: { value: unitWeight, unit: "LB" },
            ...(isHazmat && { hazMatItemInfo: DEFAULT_HAZMAT_INFO }),
        };

        return {
            billedDimension: {
                length: { value: String(L), unit: "in" },
                width:  { value: String(W), unit: "in" },
                height: { value: String(H), unit: "in" },
                dimensionType: "NET",
            },
            packagingType: dim.DimType,
            quantity: dim.Qty,
            isStackable: false,
            isMixedClass: false,
            isHazMat: isHazmat,
            weight: { value: unitWeight, unit: "LB" },
            shippedItemList: [shippedItem],
        };
    });

    const totalHandlingUnitCount = dims.reduce((sum, d) => sum + d.Qty, 0);

    return {
        request: {
            productType: "LTL",
            shipment: {
                originAddress: {
                    address: {
                        locality: originCity,
                        region: originState,
                        postalCode: originZipCode,
                        countryCode: "US",
                        companyName: "Sender Company",
                        phone: "1234567890",
                        contactList: [{ lastName: "Test", phone: "1234567890", contactType: "SENDER" }],
                    },
                },
                destinationAddress: {
                    address: {
                        locality: destCity,
                        region: destState,
                        postalCode: destZipCode,
                        countryCode: "US",
                        companyName: "Receiver Company",
                        phone: "1234567890",
                        contactList: [{ lastName: "Test", phone: "1234567890", contactType: "RECEIVER" }],
                    },
                },
                handlingUnitList,
                totalWeight: { value: wwexTotalWeight, unit: "LB" },
                totalHandlingUnitCount,
                shipmentDate: buildShipmentDate(),
                ...accessorialFlags,
            },
        },
    };
}

app.listen(4003, () => {
    console.log("App is running on PORT : 4003");
});

app.post("/rates", async (req, res) => {
    try {
        const payload = buildPayload(req.body);

        console.log("Payload", JSON.stringify(payload, null, 2));

        const response = await axios.post(API_URL, payload, {
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
            },
            timeout: 30000,
        });

        // console.log("Status:", response.status);

        const tsaOnly = req.body.tsaApprovedOnly === true;

        let data = response.data.response.offerList.map(offer => ({
            broker_source: "WWEX",
            is_tsa_approved: isTsaApproved(offer.primaryVendor.preferredName),
            carrier: offer.primaryVendor.preferredName,
            carrier_scac: offer.primaryVendor.scac,
            markup_total: offer.totalOfferPrice.value,
            rating: "-",
            service_level: offer.offeredProductList[0].shopRQShipment.timeInTransit.serviceLevel === "STANDARD" ? "Standard LTL Rate" : offer.offeredProductList[0].shopRQShipment.timeInTransit.serviceLevel,
            transit_days: offer.offeredProductList[0].shopRQShipment.timeInTransit.transitDays,
        }));

        if (tsaOnly) {
            data = data.filter(d => d.is_tsa_approved);
        }

        // console.log("Data", data);

        return res.status(200).json({ totalCarriers: data.length, data });

    } catch (error) {
        if (error.response) {
            console.error("Error Status:", error.response.status);
            console.error("Error Data:", error.response.data);
            return res.status(error.response.status).json(error.response.data);
        }
        console.error("Error:", error.message);
        return res.status(500).json({ error: error.message });
    }
});
