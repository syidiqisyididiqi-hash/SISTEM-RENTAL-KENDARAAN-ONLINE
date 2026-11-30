
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Plus,
    Search,
    Pencil,
    Trash2,
    Eye,
    EyeOff,
    BookOpen,
    Image as ImageIcon,
    RefreshCw,
} from "lucide-react";

import rentalGuideService from "@/services/rentalGuideService";
import { resolveImage } from "@/lib/rentalLocationHelpers";
import DataTable from "@/components/ui/DataTable";
import Button from "@/components/ui/Button";
import LinkButton from "@/components/ui/LinkButton";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Toast from "@/components/ui/Toast";

export default function RentalGuidePage() {
    const [guides, setGuides] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [filterStatus, setFilterStatus] = useState("all");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [selectedGuide, setSelectedGuide] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [showDeleteDialog, setShowDeleteDialog] = useState(false);
    const [toast, setToast] = useState({
        open: false,
        type: "success",
        message: "",
    });

    const fetchGuides = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const response = await rentalGuideService.getAll();

            setGuides(response.data.data || []);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Gagal mengambil data panduan rental."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchGuides();
    }, [fetchGuides]);

    const filteredGuides = useMemo(() => {
        return guides.filter((guide) => {
            const matchSearch = guide.title
                .toLowerCase()
                .includes(search.toLowerCase());

            const matchStatus =
                filterStatus === "all" ||
                Number(guide.is_active) === Number(filterStatus);

            return matchSearch && matchStatus;
        });
    }, [guides, search, filterStatus]);

    const handleStatus = async (guide) => {
        try {
            setError("");
            setSuccess("");

            const newStatus = Number(guide.is_active) === 1 ? 0 : 1;

            await rentalGuideService.updateStatus(
                guide.id,
                newStatus
            );

            const message = "Status panduan berhasil diperbarui.";
            setSuccess(message);
            setToast({
                open: true,
                type: "success",
                message,
            });
            await fetchGuides();
        } catch (err) {
            const message =
                err.response?.data?.message ||
                "Gagal mengubah status panduan.";

            setError(message);
            setToast({
                open: true,
                type: "error",
                message,
            });
        }
    };

    const handleDelete = async () => {
        if (!selectedGuide) return;

        try {
            setDeleting(true);
            setError("");
            setSuccess("");

            await rentalGuideService.remove(selectedGuide.id);

            setSelectedGuide(null);
            setShowDeleteDialog(false);

            const message = "Panduan rental berhasil dihapus.";
            setToast({
                open: true,
                type: "success",
                message,
            });

            await fetchGuides();
        } catch (err) {
            const message =
                err.response?.data?.message ||
                "Gagal menghapus panduan rental.";

            setSelectedGuide(null);
            setShowDeleteDialog(false);
            setError(message);
            setToast({
                open: true,
                type: "error",
                message,
            });
        } finally {
            setDeleting(false);
        }
    };

    const activeCount = guides.filter(
        (guide) => Number(guide.is_active) === 1
    ).length;

    const inactiveCount = guides.length - activeCount;

    const columns = [
        {
            key: "no",
            label: "No",
            render: (_, index) => index + 1,
        },
        {
            key: "image",
            label: "Gambar",
            render: (guide) => guide.image ? (
                <img
                    src={resolveImage(guide.image)}
                    alt={guide.title}
                    className="h-14 w-20 rounded-lg border border-gray-200 object-cover"
                />
            ) : (
                <div className="flex h-14 w-20 items-center justify-center rounded-lg bg-gray-100 text-gray-400">
                    <ImageIcon size={22} />
                </div>
            ),
        },
        {
            key: "title",
            label: "Judul Panduan",
            render: (guide) => (
                <div className="max-w-xs">
                    <p className="font-semibold text-gray-900">
                        {guide.title}
                    </p>
                    <p className="mt-1 truncate text-gray-500">
                        {guide.description}
                    </p>
                </div>
            ),
        },
        {
            key: "step_order",
            label: "Urutan",
            render: (guide) => guide.step_order,
        },
        {
            key: "is_active",
            label: "Status",
            render: (guide) => (
                <span className={`rounded-full px-3 py-1 text-xs font-medium ${
                    Number(guide.is_active) === 1
                        ? "bg-green-100 text-green-700"
                        : "bg-gray-100 text-gray-600"
                }`}>
                    {Number(guide.is_active) === 1 ? "Aktif" : "Nonaktif"}
                </span>
            ),
        },
        {
            key: "actions",
            label: "Aksi",
            render: (guide) => (
                <div className="flex items-center gap-2">
                    <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => handleStatus(guide)}
                    >
                        {Number(guide.is_active) === 1 ? (
                            <><EyeOff size={14} /> Nonaktifkan</>
                        ) : (
                            <><Eye size={14} /> Aktifkan</>
                        )}
                    </Button>

                    <LinkButton
                        href={`/admin/rental-guide/${guide.id}/edit`}
                        variant="edit"
                    >
                        <Pencil size={14} />
                        Edit
                    </LinkButton>

                    <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        onClick={() => {
                            setSelectedGuide(guide);
                            setShowDeleteDialog(true);
                        }}
                    >
                        <Trash2 size={14} />
                        Hapus
                    </Button>
                </div>
            ),
        },
    ];

    return (
        <div className="space-y-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <div className="flex items-center gap-2 text-sm text-gray-500">
                        <BookOpen size={16} />
                        <span>Informasi</span>
                        <span>/</span>
                        <span className="text-gray-900">
                            Cara Rental
                        </span>
                    </div>

                    <h1 className="mt-2 text-2xl font-bold text-gray-900">
                        Manajemen Cara Rental
                    </h1>

                    <p className="mt-1 text-sm text-gray-500">
                        Kelola langkah-langkah panduan penyewaan kendaraan.
                    </p>
                </div>

                <LinkButton
                    href="/admin/rental-guide/create"
                    variant="add"
                >
                    <Plus size={18} />
                    Tambah Panduan
                </LinkButton>
            </div>

            {success && (
                <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
                    {success}
                </div>
            )}

            {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-gray-200 bg-white p-5">
                    <p className="text-sm text-gray-500">
                        Total Panduan
                    </p>
                    <p className="mt-2 text-2xl font-bold text-gray-900">
                        {guides.length}
                    </p>
                </div>

                <div className="rounded-xl border border-gray-200 bg-white p-5">
                    <p className="text-sm text-gray-500">
                        Panduan Aktif
                    </p>
                    <p className="mt-2 text-2xl font-bold text-green-600">
                        {activeCount}
                    </p>
                </div>

                <div className="rounded-xl border border-gray-200 bg-white p-5">
                    <p className="text-sm text-gray-500">
                        Panduan Nonaktif
                    </p>
                    <p className="mt-2 text-2xl font-bold text-gray-500">
                        {inactiveCount}
                    </p>
                </div>
            </div>

            <div className="rounded-xl border border-gray-200 bg-white p-5">
                <div className="flex flex-col gap-3 md:flex-row">
                    <div className="relative flex-1">
                        <Search
                            size={18}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                        />

                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Cari judul panduan..."
                            className="w-full rounded-lg border border-gray-300 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        />
                    </div>

                    <select
                        value={filterStatus}
                        onChange={(e) => setFilterStatus(e.target.value)}
                        className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-blue-500"
                    >
                        <option value="all">Semua Status</option>
                        <option value="1">Aktif</option>
                        <option value="0">Nonaktif</option>
                    </select>

                    <Button
                        type="button"
                        variant="secondary"
                        onClick={fetchGuides}
                    >
                        <RefreshCw size={16} />
                        Refresh
                    </Button>
                </div>

                <div className="mt-5">
                    {error ? (
                        <p className="text-sm text-red-500">{error}</p>
                    ) : (
                        <DataTable
                            columns={columns}
                            data={filteredGuides}
                            loading={loading}
                        />
                    )}
                </div>

                <div className="mt-4 border-t border-gray-100 pt-4 text-sm text-gray-500">
                    Menampilkan {filteredGuides.length} dari {guides.length} panduan
                </div>
            </div>

            <ConfirmDialog
                open={showDeleteDialog}
                type="danger"
                title="Hapus Panduan Rental?"
                description={selectedGuide
                    ? `Apakah kamu yakin ingin menghapus panduan "${selectedGuide.title}"? Gambar yang terkait juga akan dihapus.`
                    : "Apakah kamu yakin ingin menghapus panduan rental ini?"}
                confirmText="Ya, Hapus"
                cancelText="Batal"
                onConfirm={handleDelete}
                onCancel={() => {
                    if (!deleting) {
                        setShowDeleteDialog(false);
                        setSelectedGuide(null);
                    }
                }}
                loading={deleting}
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
