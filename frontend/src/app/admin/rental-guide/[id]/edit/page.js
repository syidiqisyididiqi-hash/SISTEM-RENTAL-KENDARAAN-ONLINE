
"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
    ArrowLeft,
    ImagePlus,
    X,
} from "lucide-react";

import rentalGuideService from "@/services/rentalGuideService";
import { resolveImage } from "@/lib/rentalLocationHelpers";
import LinkButton from "@/components/ui/LinkButton";
import Button from "@/components/ui/Button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Toast from "@/components/ui/Toast";

export default function EditRentalGuidePage() {
    const router = useRouter();
    const { id } = useParams();

    const [form, setForm] = useState({
        title: "",
        description: "",
        step_order: 1,
        is_active: "1",
    });

    const [image, setImage] = useState(null);
    const [currentImage, setCurrentImage] = useState("");
    const [preview, setPreview] = useState("");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [showSaveDialog, setShowSaveDialog] = useState(false);
    const [toast, setToast] = useState({
        open: false,
        type: "success",
        message: "",
    });

    useEffect(() => {
        return () => {
            if (preview) {
                URL.revokeObjectURL(preview);
            }
        };
    }, [preview]);

    useEffect(() => {
        const fetchGuide = async () => {
            try {
                setLoading(true);

                const response = await rentalGuideService.getById(id);
                const guide = response.data.data;

                setForm({
                    title: guide.title || "",
                    description: guide.description || "",
                    step_order: guide.step_order || 1,
                    is_active: String(guide.is_active),
                });

                setCurrentImage(guide.image || "");
            } catch (err) {
                setError(
                    err.response?.data?.message ||
                    "Gagal mengambil data panduan rental."
                );
            } finally {
                setLoading(false);
            }
        };

        if (id) fetchGuide();
    }, [id]);

    const handleChange = (e) => {
        const { name, value } = e.target;

        setForm((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const handleImage = (e) => {
        const file = e.target.files?.[0];

        if (!file) {
            setImage(null);
            setPreview("");
            return;
        }

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp",
        ];

        if (!allowedTypes.includes(file.type)) {
            const message = "Format gambar harus JPG, PNG, atau WEBP.";
            setError(message);
            setToast({
                open: true,
                type: "error",
                message,
            });
            e.target.value = "";
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            const message = "Ukuran gambar maksimal 5 MB.";
            setError(message);
            setToast({
                open: true,
                type: "error",
                message,
            });
            e.target.value = "";
            return;
        }

        setError("");
        setImage(file);
        setPreview(URL.createObjectURL(file));
    };

    const handleSubmit = (e) => {
        e.preventDefault();

        if (!form.title.trim() || !form.description.trim()) {
            const message = "Judul dan deskripsi wajib diisi.";
            setError(message);
            setToast({
                open: true,
                type: "error",
                message,
            });
            return;
        }

        if (
            !Number.isInteger(Number(form.step_order)) ||
            Number(form.step_order) < 1
        ) {
            const message = "Urutan langkah harus berupa angka minimal 1.";
            setError(message);
            setToast({
                open: true,
                type: "error",
                message,
            });
            return;
        }

        setError("");
        setShowSaveDialog(true);
    };

    const handleSave = async () => {
        try {
            setSaving(true);
            setError("");

            const formData = new FormData();

            formData.append("title", form.title.trim());
            formData.append("description", form.description.trim());
            formData.append("step_order", form.step_order);
            formData.append("is_active", form.is_active);

            if (image) {
                formData.append("image", image);
            }

            await rentalGuideService.update(id, formData);

            setShowSaveDialog(false);
            setToast({
                open: true,
                type: "success",
                message: "Panduan rental berhasil diperbarui.",
            });

            setTimeout(() => {
                router.push("/admin/rental-guide");
            }, 1500);
        } catch (err) {
            const message =
                err.response?.data?.message ||
                "Gagal memperbarui panduan rental.";

            setShowSaveDialog(false);
            setError(message);
            setToast({
                open: true,
                type: "error",
                message,
            });
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="py-20 text-center text-sm text-gray-500">
                Memuat data panduan...
            </div>
        );
    }

    if (error && !form.title) {
        return (
            <div className="space-y-4">
                <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    {error}
                </div>

                <LinkButton
                    href="/admin/rental-guide"
                    variant="cancel"
                >
                    <ArrowLeft size={16} />
                    Kembali ke daftar panduan
                </LinkButton>
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-4xl space-y-6">
            <div>
                <LinkButton
                    href="/admin/rental-guide"
                    variant="cancel"
                >
                    <ArrowLeft size={17} />
                    Kembali ke daftar panduan
                </LinkButton>

                <h1 className="mt-4 text-2xl font-bold text-gray-900">
                    Edit Panduan Rental
                </h1>

                <p className="mt-1 text-sm text-gray-500">
                    Perbarui informasi langkah panduan rental.
                </p>
            </div>

            {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            <form
                onSubmit={handleSubmit}
                className="space-y-6 rounded-xl border border-gray-200 bg-white p-6"
            >
                <div className="space-y-2">
                    <label className="text-sm font-semibold text-gray-700">
                        Judul Panduan
                    </label>

                    <input
                        type="text"
                        name="title"
                        value={form.title}
                        onChange={handleChange}
                        maxLength={150}
                        required
                        className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-blue-500"
                    />
                </div>

                <div className="space-y-2">
                    <label className="text-sm font-semibold text-gray-700">
                        Deskripsi
                    </label>

                    <textarea
                        name="description"
                        value={form.description}
                        onChange={handleChange}
                        rows={5}
                        required
                        className="w-full resize-y rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-blue-500"
                    />
                </div>

                <div className="space-y-3">
                    <label className="text-sm font-semibold text-gray-700">
                        Gambar Panduan
                    </label>

                    {(preview || currentImage) && (
                        <div className="relative w-fit">
                            <img
                                src={
                                    preview ||
                                    resolveImage(currentImage)
                                }
                                alt="Gambar panduan rental"
                                className="h-48 w-72 rounded-lg border border-gray-200 object-cover"
                            />

                            {image && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setImage(null);
                                        setPreview("");
                                    }}
                                    className="absolute -right-2 -top-2 rounded-full bg-red-600 p-1.5 text-white hover:bg-red-700"
                                    title="Batalkan gambar baru"
                                >
                                    <X size={16} />
                                </button>
                            )}
                        </div>
                    )}

                    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-gray-300 px-4 py-4 text-sm text-gray-600 hover:border-blue-400 hover:bg-blue-50">
                        <ImagePlus size={19} />
                        {image ? image.name : "Pilih gambar baru"}

                        <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={handleImage}
                            className="hidden"
                        />
                    </label>

                    <p className="text-xs text-gray-500">
                        JPG, PNG, WEBP. Maksimal 5 MB. Kosongkan jika tidak ingin mengganti gambar.
                    </p>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div className="space-y-2">
                        <label className="text-sm font-semibold text-gray-700">
                            Urutan Langkah
                        </label>

                        <input
                            type="number"
                            name="step_order"
                            value={form.step_order}
                            onChange={handleChange}
                            min="1"
                            required
                            className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-blue-500"
                        />
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm font-semibold text-gray-700">
                            Status
                        </label>

                        <select
                            name="is_active"
                            value={form.is_active}
                            onChange={handleChange}
                            className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-blue-500"
                        >
                            <option value="1">Aktif</option>
                            <option value="0">Nonaktif</option>
                        </select>
                    </div>
                </div>

                <div className="flex flex-col-reverse justify-end gap-3 border-t border-gray-100 pt-5 sm:flex-row">
                    <LinkButton
                        href="/admin/rental-guide"
                        variant="cancel"
                    >
                        Batal
                    </LinkButton>

                    <Button
                        type="submit"
                        variant="success"
                        loading={saving}
                    >
                        Simpan Perubahan
                    </Button>
                </div>
            </form>

            <ConfirmDialog
                open={showSaveDialog}
                type="success"
                title="Simpan Perubahan?"
                description="Apakah kamu yakin ingin menyimpan perubahan pada panduan rental ini?"
                confirmText="Ya, Simpan"
                cancelText="Batal"
                onConfirm={handleSave}
                onCancel={() => {
                    if (!saving) {
                        setShowSaveDialog(false);
                    }
                }}
                loading={saving}
            />

            <Toast
                open={toast.open}
                type={toast.type}
                message={toast.message}
                onClose={() =>
                    setToast({
                        open: false,
                        type: "success",
                        message: "",
                    })
                }
            />
        </div>
    );
}
