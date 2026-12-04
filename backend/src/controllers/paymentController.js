const fs = require("fs");
const path = require("path");
const paymentService = require("../services/paymentService");

const allowedPaymentMethods = ["qris", "cash"];
const paymentUploadDirectory = path.resolve(
    __dirname,
    "../../uploads/payments"
);
const paymentProofPrefix = "/uploads/payments/";

const getPaymentProofPath = (paymentProof) => {
    if (
        typeof paymentProof !== "string" ||
        !paymentProof.startsWith(paymentProofPrefix)
    ) {
        return null;
    }

    const filename = paymentProof.slice(paymentProofPrefix.length);

    if (
        !filename ||
        filename === "." ||
        filename === ".." ||
        filename !== path.basename(filename) ||
        filename.includes("\\")
    ) {
        return null;
    }

    const filePath = path.resolve(paymentUploadDirectory, filename);

    return path.dirname(filePath) === paymentUploadDirectory
        ? filePath
        : null;
};

const removePaymentProof = async (paymentProof) => {
    const filePath = getPaymentProofPath(paymentProof);

    if (!filePath) {
        return;
    }

    try {
        await fs.promises.unlink(filePath);
    } catch (error) {
        if (error.code !== "ENOENT") {
            throw error;
        }
    }
};

const removeUploadedPaymentProof = async (file) => {
    if (!file?.path) {
        return;
    }

    const filePath = path.resolve(file.path);

    if (path.dirname(filePath) !== paymentUploadDirectory) {
        throw new Error("File bukti pembayaran berada di lokasi yang tidak valid.");
    }

    try {
        await fs.promises.unlink(filePath);
    } catch (error) {
        if (error.code !== "ENOENT") {
            throw error;
        }
    }
};

const getAllPayments = async (req, res) => {
    try {
        const {
            search = "",
            status = "",
            paymentMethod = "",
            startDate = "",
            endDate = "",
            sortBy = "created_at",
            sortOrder = "desc",
            page = 1,
            limit = 10,
        } = req.query;

        const result = await paymentService.getAllPayments({
            search,
            status,
            paymentMethod,
            startDate,
            endDate,
            sortBy,
            sortOrder,
            page,
            limit,
        });

        res.status(200).json({
            success: true,
            message: "Data pembayaran berhasil diambil",
            data: result.data,
            pagination: result.pagination,
        });
    } catch (error) {
        console.error("Get all payments error:", error);

        res.status(500).json({
            success: false,
            message: "Gagal mengambil data pembayaran",
        });
    }
};

const getPaymentById = async (req, res) => {
    try {
        const { id } = req.params;

        const payment = await paymentService.getPaymentById(id);

        if (!payment) {
            return res.status(404).json({
                success: false,
                message: "Pembayaran tidak ditemukan",
            });
        }

        res.status(200).json({
            success: true,
            message: "Data pembayaran berhasil diambil",
            data: payment,
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: "Gagal mengambil data pembayaran",
        });
    }
};

const getPaymentByBookingId = async (req, res) => {
    try {
        const { bookingId } = req.params;

        const payments =
            await paymentService.getPaymentByBookingId(bookingId);

        res.status(200).json({
            success: true,
            message: "Data pembayaran booking berhasil diambil",
            data: payments,
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: "Gagal mengambil data pembayaran booking",
        });
    }
};

const createPayment = async (req, res) => {
    try {
        const {
            booking_id,
            payment_method,
            amount,
        } = req.body;

        if (!booking_id || !payment_method || !amount) {
            return res.status(400).json({
                success: false,
                message:
                    "booking_id, payment_method, dan amount wajib diisi",
            });
        }

        if (!allowedPaymentMethods.includes(payment_method)) {
            return res.status(400).json({
                success: false,
                message: "Metode pembayaran tidak valid",
            });
        }

        const payment = await paymentService.createPayment({
            booking_id,
            payment_method,
            amount,
        });

        res.status(201).json({
            success: true,
            message: "Pembayaran berhasil dibuat",
            data: payment,
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: "Gagal membuat pembayaran",
        });
    }
};

const submitPaymentProof = async (req, res) => {
    if (!req.file) {
        return res.status(400).json({
            success: false,
            message: "Bukti pembayaran wajib diunggah.",
        });
    }

    let proofSaved = false;

    try {
        const { booking_id, payment_method } = req.body;

        if (!booking_id || !payment_method) {
            await removeUploadedPaymentProof(req.file);
            return res.status(400).json({
                success: false,
                message: "booking_id dan payment_method wajib diisi.",
            });
        }

        if (!allowedPaymentMethods.includes(payment_method)) {
            await removeUploadedPaymentProof(req.file);
            return res.status(400).json({
                success: false,
                message: "Metode pembayaran tidak valid.",
            });
        }

        const result = await paymentService.submitPaymentProof({
            booking_id,
            user_id: req.user.id,
            payment_method,
            payment_proof: `/uploads/payments/${req.file.filename}`,
        });
        proofSaved = true;

        try {
            await removePaymentProof(result.previousPaymentProof);
        } catch (error) {
            console.error("Replace payment proof cleanup error:", error);

            return res.status(500).json({
                success: false,
                message:
                    "Bukti pembayaran berhasil diperbarui, tetapi file bukti lama gagal dihapus.",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Bukti pembayaran berhasil dikirim.",
            data: result.payment,
        });
    } catch (error) {
        console.error("Submit payment proof error:", error);

        if (!proofSaved) {
            try {
                await removeUploadedPaymentProof(req.file);
            } catch (cleanupError) {
                console.error(
                    "Failed to clean up uploaded payment proof:",
                    cleanupError
                );
            }
        }

        return res.status(error.statusCode || 500).json({
            success: false,
            message:
                error.message || "Gagal mengirim bukti pembayaran.",
        });
    }
};

const updatePayment = async (req, res) => {
    let proofSaved = false;

    try {
        const { id } = req.params;

        const existingPayment =
            await paymentService.getPaymentById(id);

        if (!existingPayment) {
            await removeUploadedPaymentProof(req.file);
            return res.status(404).json({
                success: false,
                message: "Pembayaran tidak ditemukan",
            });
        }

        const {
            payment_method,
            amount,
            payment_proof,
        } = req.body;

        if (!payment_method || !amount) {
            await removeUploadedPaymentProof(req.file);
            return res.status(400).json({
                success: false,
                message: "payment_method dan amount wajib diisi",
            });
        }

        if (!allowedPaymentMethods.includes(payment_method)) {
            await removeUploadedPaymentProof(req.file);
            return res.status(400).json({
                success: false,
                message: "Metode pembayaran tidak valid",
            });
        }

        if (
            payment_proof !== undefined &&
            !req.file &&
            payment_proof !== null &&
            typeof payment_proof !== "string"
        ) {
            await removeUploadedPaymentProof(req.file);
            return res.status(400).json({
                success: false,
                message: "Bukti pembayaran tidak valid",
            });
        }

        const updatedPaymentProof = req.file
            ? `/uploads/payments/${req.file.filename}`
            : payment_proof === undefined
                ? existingPayment.payment_proof
                : payment_proof?.trim() || null;

        const payment = await paymentService.updatePayment(id, {
            payment_method,
            amount,
            payment_proof: updatedPaymentProof,
        });
        proofSaved = true;

        if (
            existingPayment.payment_proof !== payment.payment_proof
        ) {
            try {
                await removePaymentProof(existingPayment.payment_proof);
            } catch (error) {
                console.error("Update payment proof cleanup error:", error);

                return res.status(500).json({
                    success: false,
                    message:
                        "Pembayaran berhasil diperbarui, tetapi file bukti lama gagal dihapus.",
                });
            }
        }

        res.status(200).json({
            success: true,
            message: "Pembayaran berhasil diperbarui",
            data: payment,
        });
    } catch (error) {
        console.error(error);

        if (req.file && !proofSaved) {
            try {
                await removeUploadedPaymentProof(req.file);
            } catch (cleanupError) {
                console.error(
                    "Failed to clean up uploaded payment proof:",
                    cleanupError
                );
            }
        }

        res.status(500).json({
            success: false,
            message: "Gagal memperbarui pembayaran",
        });
    }
};

const updatePaymentStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        const existingPayment =
            await paymentService.getPaymentById(id);

        if (!existingPayment) {
            return res.status(404).json({
                success: false,
                message: "Pembayaran tidak ditemukan",
            });
        }

        const allowedPaymentStatuses = [
            "pending",
            "paid",
            "rejected",
            "cancelled",
            "refund_pending",
            "refunded",
        ];

        if (!allowedPaymentStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Status pembayaran tidak valid",
            });
        }

        const payment =
            await paymentService.updatePaymentStatus(id, status);

        res.status(200).json({
            success: true,
            message: "Status pembayaran berhasil diperbarui",
            data: payment,
        });
        
        } catch (error) {
        console.error("Update payment status error:", error);

        res.status(error.statusCode || 500).json({
            success: false,
            message:
                error.message ||
                "Gagal memperbarui status pembayaran",
        });
    }
};

const deletePayment = async (req, res) => {
    try {
        const { id } = req.params;

        const existingPayment =
            await paymentService.getPaymentById(id);

        if (!existingPayment) {
            return res.status(404).json({
                success: false,
                message: "Pembayaran tidak ditemukan",
            });
        }

        const deleted = await paymentService.deletePayment(id);

        if (!deleted) {
            return res.status(404).json({
                success: false,
                message: "Pembayaran tidak ditemukan",
            });
        }

        try {
            await removePaymentProof(existingPayment.payment_proof);
        } catch (error) {
            console.error("Delete payment proof error:", error);

            return res.status(500).json({
                success: false,
                message:
                    "Pembayaran telah dihapus, tetapi file bukti pembayaran gagal dihapus.",
            });
        }

        res.status(200).json({
            success: true,
            message: "Pembayaran berhasil dihapus",
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: "Gagal menghapus pembayaran",
        });
    }
};

module.exports = {
    getAllPayments,
    getPaymentById,
    getPaymentByBookingId,
    createPayment,
    submitPaymentProof,
    updatePayment,
    updatePaymentStatus,
    deletePayment,
};