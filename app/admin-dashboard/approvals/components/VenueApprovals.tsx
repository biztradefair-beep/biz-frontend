// app/admin/approvals/components/VenueApprovals.tsx
"use client"

import { useEffect, useMemo, useState, useRef } from "react"
import { ApprovalBulkActions } from "./ApprovalBulkActions"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Clock, Loader2, RefreshCw, Trash2, Users } from "lucide-react"
import {
    ApproveVenueDialog,
    RejectVenueDialog,
    ViewVenueDialog,
} from "../../venues/components"
import { useVenueManagement } from "../../venues/hooks/useVenueManagement"
import type { Venue, VenueTab } from "../../venues/types/venue.types"

type ApprovalsVenueTab = "pending" | "active" | "delete"

export default function VenueApprovals() {
    const vm = useVenueManagement("pending")
    const [approvalsTab, setApprovalsTab] = useState<ApprovalsVenueTab>("pending")
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
    const [deleteSelectedIds, setDeleteSelectedIds] = useState<Set<string>>(new Set())
    const [bulkIds, setBulkIds] = useState<string[]>([])
    const [bulkDeleteIds, setBulkDeleteIds] = useState<string[]>([])
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
    const [bulkApproving, setBulkApproving] = useState(false)
    const [bulkDeleting, setBulkDeleting] = useState(false)
    const confirmationInProgress = useRef(false)
    const deleteConfirmationInProgress = useRef(false)

    const pendingList = vm.filteredPendingVenues || vm.pendingVenues || []
    const allVenuesList = vm.filteredVenues || []
    const venuesWithoutEvents = useMemo(
        () => allVenuesList.filter((v) => (v.totalEvents ?? 0) === 0),
        [allVenuesList],
    )

    useEffect(() => {
        const valid = new Set(pendingList.map((v) => v.id))
        setSelectedIds((prev) => {
            const next = new Set([...prev].filter((id) => valid.has(id)))
            if (next.size === prev.size) return prev
            return next
        })
    }, [pendingList])

    useEffect(() => {
        const valid = new Set(allVenuesList.map((v) => v.id))
        setDeleteSelectedIds((prev) => {
            const next = new Set([...prev].filter((id) => valid.has(id)))
            if (next.size === prev.size) return prev
            return next
        })
    }, [allVenuesList])

    const openBulkApprove = (ids: string[]) => {
        if (ids.length === 0) return
        vm.setSelectedVenue(null)
        setBulkIds(ids)
        vm.setIsApproveDialogOpen(true)
    }

    const openSingleApprove = (venue: Venue) => {
        setBulkIds([])
        vm.setSelectedVenue(venue)
        vm.setIsApproveDialogOpen(true)
    }

    const openBulkDelete = (ids: string[]) => {
        if (ids.length === 0) return
        setBulkDeleteIds(ids)
        setIsDeleteDialogOpen(true)
    }

    const handleConfirmApprove = async () => {
        if (confirmationInProgress.current || vm.isApproving) return
        if (bulkIds.length > 0) {
            confirmationInProgress.current = true
            setBulkApproving(true)
            try {
                const approved = await vm.handleBulkApproveVenues(bulkIds)
                if (approved) {
                    setSelectedIds(new Set())
                    setBulkIds([])
                }
            } finally {
                confirmationInProgress.current = false
                setBulkApproving(false)
            }
            return
        }
        if (vm.selectedVenue) {
            await vm.handleApproveVenue(vm.selectedVenue.id)
        }
    }

    const handleConfirmDelete = async () => {
        if (deleteConfirmationInProgress.current || vm.isDeleting || bulkDeleteIds.length === 0) return
        deleteConfirmationInProgress.current = true
        setBulkDeleting(true)
        try {
            const deleted = await vm.handleBulkDeleteVenues(bulkDeleteIds)
            if (deleted) {
                setSelectedIds(new Set())
                setDeleteSelectedIds(new Set())
                setBulkDeleteIds([])
                setIsDeleteDialogOpen(false)
            }
        } finally {
            deleteConfirmationInProgress.current = false
            setBulkDeleting(false)
        }
    }

    const deleteSummary = useMemo(() => {
        const byId = new Map(allVenuesList.map((v) => [v.id, v]))
        let willDelete = 0
        let willSkip = 0
        for (const id of bulkDeleteIds) {
            const venue = byId.get(id)
            if (!venue) continue
            if ((venue.totalEvents ?? 0) > 0) willSkip += 1
            else willDelete += 1
        }
        return { willDelete, willSkip }
    }, [allVenuesList, bulkDeleteIds])

    const busy = bulkApproving || vm.isApproving || bulkDeleting || vm.isDeleting

    if (vm.loading) {
        return (
            <div className="flex min-h-64 items-center justify-center">
                <RefreshCw className="h-8 w-8 animate-spin text-blue-600" />
            </div>
        )
    }

    return (
        <div className="space-y-6">
            <Tabs
                value={approvalsTab}
                onValueChange={(value) => {
                    const next = value as ApprovalsVenueTab
                    setApprovalsTab(next)
                    if (next === "pending" || next === "active") {
                        vm.setActiveTab(next as VenueTab)
                    }
                    setSelectedIds(new Set())
                    setDeleteSelectedIds(new Set())
                }}
                className="w-full"
            >
                <TabsList className="mb-6 grid h-auto w-full max-w-xl grid-cols-3 gap-1 rounded-lg bg-muted/60 p-1">
                    <TabsTrigger value="pending" disabled={busy} className="flex items-center gap-2">
                        <Clock className="h-4 w-4" />
                        Pending
                        {vm.stats.pendingVenuesCount > 0 && (
                            <Badge variant="secondary" className="ml-1 bg-yellow-100 text-yellow-800">
                                {vm.stats.pendingVenuesCount}
                            </Badge>
                        )}
                    </TabsTrigger>
                    <TabsTrigger value="active" disabled={busy} className="flex items-center gap-2">
                        <Users className="h-4 w-4" />
                        Active
                        <Badge variant="secondary" className="ml-1 bg-green-100 text-green-800">
                            {vm.stats.activeVenues}
                        </Badge>
                    </TabsTrigger>
                    <TabsTrigger value="delete" disabled={busy} className="flex items-center gap-2">
                        <Trash2 className="h-4 w-4" />
                        Delete Venues
                        {venuesWithoutEvents.length > 0 && (
                            <Badge variant="secondary" className="ml-1 bg-red-100 text-red-800">
                                {venuesWithoutEvents.length}
                            </Badge>
                        )}
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="pending">
                    <VenueList
                        venues={pendingList}
                        vm={vm}
                        type="pending"
                        selectedIds={selectedIds}
                        onSelectedIdsChange={setSelectedIds}
                        onApproveAll={() => openBulkApprove(pendingList.map((v) => v.id))}
                        onApproveSelected={() => openBulkApprove([...selectedIds])}
                        onDeleteSelected={() => openBulkDelete([...selectedIds])}
                        onApproveOne={openSingleApprove}
                        busy={busy}
                    />
                </TabsContent>

                <TabsContent value="active">
                    <VenueList
                        venues={vm.filteredActiveVenues || []}
                        vm={vm}
                        type="active"
                    />
                </TabsContent>

                <TabsContent value="delete">
                    <DeleteVenuesList
                        venues={allVenuesList}
                        selectedIds={deleteSelectedIds}
                        onSelectedIdsChange={setDeleteSelectedIds}
                        onDeleteSelected={() => openBulkDelete([...deleteSelectedIds])}
                        onDeleteAllEmpty={() => openBulkDelete(venuesWithoutEvents.map((v) => v.id))}
                        busy={busy}
                    />
                </TabsContent>
            </Tabs>

            <ViewVenueDialog
                isOpen={vm.isViewDialogOpen}
                onClose={() => vm.setIsViewDialogOpen(false)}
                venue={vm.selectedVenue}
                loading={vm.detailLoading}
            />

            <ApproveVenueDialog
                isOpen={vm.isApproveDialogOpen}
                onClose={() => {
                    if (bulkApproving || vm.isApproving) return
                    vm.setIsApproveDialogOpen(false)
                    setBulkIds([])
                }}
                onConfirm={() => void handleConfirmApprove()}
                count={bulkIds.length || 1}
                confirming={bulkApproving || vm.isApproving}
            />

            <Dialog
                open={isDeleteDialogOpen}
                onOpenChange={(open) => {
                    if (!open && !(bulkDeleting || vm.isDeleting)) {
                        setIsDeleteDialogOpen(false)
                        setBulkDeleteIds([])
                    }
                }}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-red-600">
                            <Trash2 className="h-5 w-5" />
                            Delete Venues Without Events
                        </DialogTitle>
                        <DialogDescription>
                            {deleteSummary.willDelete} venue(s) with no events will be permanently deleted.
                            {deleteSummary.willSkip > 0
                                ? ` ${deleteSummary.willSkip} selected venue(s) have events and will be skipped.`
                                : ""}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="flex flex-col gap-2 sm:flex-row">
                        <Button
                            variant="outline"
                            onClick={() => {
                                setIsDeleteDialogOpen(false)
                                setBulkDeleteIds([])
                            }}
                            className="w-full sm:w-auto"
                            disabled={bulkDeleting || vm.isDeleting}
                        >
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={() => void handleConfirmDelete()}
                            className="w-full sm:w-auto"
                            disabled={bulkDeleting || vm.isDeleting || deleteSummary.willDelete === 0}
                        >
                            {bulkDeleting || vm.isDeleting ? (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            ) : (
                                <Trash2 className="mr-2 h-4 w-4" />
                            )}
                            {bulkDeleting || vm.isDeleting
                                ? "Deleting..."
                                : `Delete ${deleteSummary.willDelete} venue(s)`}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <RejectVenueDialog
                isOpen={vm.isRejectDialogOpen}
                onClose={() => vm.setIsRejectDialogOpen(false)}
                onReject={(reason) => vm.selectedVenue && void vm.handleRejectVenue(vm.selectedVenue.id, reason)}
                venueName={vm.selectedVenue?.venueName}
            />
        </div>
    )
}

function DeleteVenuesList({
    venues,
    selectedIds,
    onSelectedIdsChange,
    onDeleteSelected,
    onDeleteAllEmpty,
    busy = false,
}: {
    venues: Venue[]
    selectedIds: Set<string>
    onSelectedIdsChange: (next: Set<string>) => void
    onDeleteSelected: () => void
    onDeleteAllEmpty: () => void
    busy?: boolean
}) {
    const allIds = useMemo(() => venues.map((v) => v.id), [venues])
    const emptyCount = useMemo(() => venues.filter((v) => (v.totalEvents ?? 0) === 0).length, [venues])
    const selectedCount = selectedIds.size
    const allSelected = venues.length > 0 && selectedCount === venues.length

    const selectedStats = useMemo(() => {
        let withoutEvents = 0
        let withEvents = 0
        for (const v of venues) {
            if (!selectedIds.has(v.id)) continue
            if ((v.totalEvents ?? 0) > 0) withEvents += 1
            else withoutEvents += 1
        }
        return { withoutEvents, withEvents }
    }, [venues, selectedIds])

    const toggleOne = (id: string, checked: boolean) => {
        const next = new Set(selectedIds)
        if (checked) next.add(id)
        else next.delete(id)
        onSelectedIdsChange(next)
    }

    const toggleAll = (checked: boolean) => {
        onSelectedIdsChange(checked ? new Set(allIds) : new Set())
    }

    if (venues.length === 0) {
        return (
            <div className="text-center py-12">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gray-100 mb-4">
                    <Trash2 className="h-8 w-8 text-gray-400" />
                </div>
                <h3 className="text-lg font-semibold mb-2">No Venues Found</h3>
                <p className="text-gray-500">There are no venues available to delete.</p>
            </div>
        )
    }

    return (
        <div className="space-y-4">
            <div className="mb-3 flex flex-col gap-3 rounded-lg border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                    <label className="flex items-center gap-2 text-sm font-medium">
                        <Checkbox
                            aria-label="Select all venues"
                            checked={allSelected ? true : selectedCount > 0 ? "indeterminate" : false}
                            onCheckedChange={(value) => toggleAll(value === true)}
                            disabled={busy || venues.length === 0}
                        />
                        Select all ({venues.length})
                    </label>
                    <p className="text-xs text-muted-foreground" role="status">
                        {selectedCount} selected ({selectedStats.withoutEvents} without events, {selectedStats.withEvents} with events will be skipped)
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button
                        size="sm"
                        variant="outline"
                        disabled={busy || selectedCount === 0}
                        onClick={onDeleteSelected}
                    >
                        Delete selected{selectedCount > 0 ? ` (${selectedCount})` : ""}
                    </Button>
                    <Button
                        size="sm"
                        variant="destructive"
                        disabled={busy || emptyCount === 0}
                        onClick={onDeleteAllEmpty}
                    >
                        {busy ? (
                            <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                        ) : (
                            <Trash2 className="mr-1.5 h-4 w-4" />
                        )}
                        {busy ? "Deleting..." : `Delete all without events (${emptyCount})`}
                    </Button>
                </div>
            </div>

            {venues.map((venue) => {
                const eventCount = venue.totalEvents ?? 0
                const hasEvents = eventCount > 0
                return (
                    <div key={venue.id} className="bg-white rounded-lg border p-6 hover:shadow-lg transition-shadow">
                        <div className="flex items-start justify-between gap-4">
                            <div className="flex min-w-0 flex-1 items-start gap-3">
                                <Checkbox
                                    className="mt-1"
                                    checked={selectedIds.has(venue.id)}
                                    disabled={busy}
                                    onCheckedChange={(value) => toggleOne(venue.id, value === true)}
                                    aria-label={`Select ${venue.venueName || "venue"}`}
                                />
                                <div className="min-w-0 flex-1">
                                    <h3 className="text-lg font-semibold">{venue.venueName || "Unnamed Venue"}</h3>
                                    <p className="text-sm text-gray-500 mt-1">
                                        {[venue.city, venue.country].filter(Boolean).join(", ") || "Location not set"}
                                    </p>
                                    <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-gray-600">
                                        <span>Capacity: {venue.maxCapacity?.toLocaleString() || "N/A"}</span>
                                        <span>Email: {venue.email || "N/A"}</span>
                                        <span>Events: {eventCount}</span>
                                    </div>
                                </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                                {hasEvents ? (
                                    <Badge className="bg-amber-100 text-amber-800">
                                        Has {eventCount} event{eventCount === 1 ? "" : "s"} (protected)
                                    </Badge>
                                ) : (
                                    <Badge className="bg-red-100 text-red-800">
                                        No events (deletable)
                                    </Badge>
                                )}
                            </div>
                        </div>
                    </div>
                )
            })}
        </div>
    )
}

function VenueList({
    venues,
    vm,
    type,
    selectedIds,
    onSelectedIdsChange,
    onApproveAll,
    onApproveSelected,
    onDeleteSelected,
    onApproveOne,
    busy = false,
}: {
    venues: Venue[]
    vm: ReturnType<typeof useVenueManagement>
    type: "pending" | "active"
    selectedIds?: Set<string>
    onSelectedIdsChange?: (next: Set<string>) => void
    onApproveAll?: () => void
    onApproveSelected?: () => void
    onDeleteSelected?: () => void
    onApproveOne?: (venue: Venue) => void
    busy?: boolean
}) {
    const allIds = useMemo(() => venues.map((v) => v.id), [venues])
    const selectedCount = selectedIds?.size ?? 0

    const toggleOne = (id: string, checked: boolean) => {
        if (!selectedIds || !onSelectedIdsChange) return
        const next = new Set(selectedIds)
        if (checked) next.add(id)
        else next.delete(id)
        onSelectedIdsChange(next)
    }

    const toggleAll = (checked: boolean) => {
        if (!onSelectedIdsChange) return
        onSelectedIdsChange(checked ? new Set(allIds) : new Set())
    }

    if (venues.length === 0) {
        return (
            <div className="text-center py-12">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gray-100 mb-4">
                    {type === "pending" ? (
                        <Clock className="h-8 w-8 text-gray-400" />
                    ) : (
                        <Users className="h-8 w-8 text-gray-400" />
                    )}
                </div>
                <h3 className="text-lg font-semibold mb-2">
                    No {type === "pending" ? "Pending" : "Active"} Venues
                </h3>
                <p className="text-gray-500">
                    {type === "pending"
                        ? "All venue submissions have been reviewed."
                        : "No approved venues found."}
                </p>
            </div>
        )
    }

    return (
        <div className="space-y-4">
            {type === "pending" && (
                <ApprovalBulkActions
                    entity="venues"
                    totalCount={venues.length}
                    selectedCount={selectedCount}
                    onSelectAll={toggleAll}
                    onApproveSelected={() => onApproveSelected?.()}
                    onApproveAll={() => onApproveAll?.()}
                    onDeleteSelected={onDeleteSelected}
                    approving={busy}
                />
            )}

            {venues.map((venue) => (
                <div key={venue.id} className="bg-white rounded-lg border p-6 hover:shadow-lg transition-shadow">
                    <div className="flex items-start justify-between gap-4">
                        <div className="flex min-w-0 flex-1 items-start gap-3">
                            {type === "pending" && (
                                <Checkbox
                                    className="mt-1"
                                    checked={selectedIds?.has(venue.id) ?? false}
                                    disabled={busy}
                                    onCheckedChange={(value) => toggleOne(venue.id, value === true)}
                                    aria-label={`Select ${venue.venueName || "venue"}`}
                                />
                            )}
                            <div className="min-w-0 flex-1">
                                <h3 className="text-lg font-semibold">{venue.venueName || "Unnamed Venue"}</h3>
                                <p className="text-sm text-gray-500 mt-1">
                                    {[venue.city, venue.country].filter(Boolean).join(", ") || "Location not set"}
                                </p>
                                <div className="mt-2 flex items-center gap-4 text-sm text-gray-600">
                                    <span>Capacity: {venue.maxCapacity?.toLocaleString() || "N/A"}</span>
                                    <span>Email: {venue.email || "N/A"}</span>
                                </div>
                            </div>
                        </div>
                        {type === "pending" && (
                            <div className="flex shrink-0 items-center gap-2">
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                        vm.setSelectedVenue(venue)
                                        vm.setIsViewDialogOpen(true)
                                    }}
                                >
                                    Review
                                </Button>
                                <Button
                                    size="sm"
                                    className="bg-green-600 hover:bg-green-700"
                                    disabled={busy}
                                    onClick={() => onApproveOne?.(venue)}
                                >
                                    Approve
                                </Button>
                                <Button
                                    size="sm"
                                    variant="destructive"
                                    disabled={busy}
                                    onClick={() => {
                                        vm.setSelectedVenue(venue)
                                        vm.setIsRejectDialogOpen(true)
                                    }}
                                >
                                    Reject
                                </Button>
                            </div>
                        )}
                        {type === "active" && (
                            <div className="flex items-center gap-2">
                                <Badge className="bg-green-100 text-green-800">Active</Badge>
                            </div>
                        )}
                    </div>
                </div>
            ))}
        </div>
    )
}
