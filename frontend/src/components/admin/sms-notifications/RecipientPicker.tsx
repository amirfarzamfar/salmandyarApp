'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
    Check,
    ChevronDown,
    Loader2,
    Pencil,
    Plus,
    Search,
    Trash2,
    UserPlus,
    X,
} from 'lucide-react';
import {
    ManualSmsRecipient,
    SmsRecipientCandidate,
    SmsRoleOption,
    smsNotificationsService,
} from '@/services/sms-notifications.service';

export interface RecipientValue {
    recipientUserIds: string[];
    manualRecipients: ManualSmsRecipient[];
}

interface RecipientPickerProps {
    roleOptions: SmsRoleOption[];
    value: RecipientValue;
    onChange: (patch: Partial<RecipientValue>) => void;
    roleTitle?: string;
    roleHint?: string;
    disabled?: boolean;
}

const emptyManual: ManualSmsRecipient = { firstName: '', lastName: '', mobile: '' };

/** نرمال‌سازی شماره موبایل ایرانی به قالب 09XXXXXXXXX (هماهنگ با بک‌اند). */
export function normalizeMobile(value: string): string {
    const digits = (value || '')
        .replace(/[\u06F0-\u06F9]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0x06f0))
        .replace(/[\u0660-\u0669]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0x0660))
        .replace(/\D/g, '');

    let normalized = digits;
    if (normalized.startsWith('0098')) {
        normalized = '0' + normalized.slice(4);
    } else if (normalized.startsWith('98') && normalized.length >= 12) {
        normalized = '0' + normalized.slice(2);
    } else if (normalized.startsWith('9') && normalized.length === 10) {
        normalized = '0' + normalized;
    }

    return /^09\d{9}$/.test(normalized) ? normalized : '';
}

export default function RecipientPicker({
    roleOptions,
    value,
    onChange,
    roleTitle = 'انتخاب از گروه‌های نقش',
    roleHint = 'برای دیدن افراد هر نقش، روی آن کلیک کنید و سپس افراد دلخواه همان نقش را انتخاب کنید.',
    disabled = false,
}: RecipientPickerProps) {
    const [selectedUsers, setSelectedUsers] = useState<SmsRecipientCandidate[]>([]);
    const [expandedRoles, setExpandedRoles] = useState<string[]>([]);
    const [roleMembers, setRoleMembers] = useState<SmsRecipientCandidate[]>([]);
    const [roleMembersLoading, setRoleMembersLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [searchResults, setSearchResults] = useState<SmsRecipientCandidate[]>([]);
    const [searching, setSearching] = useState(false);

    const [manualForm, setManualForm] = useState<ManualSmsRecipient>(emptyManual);
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [manualError, setManualError] = useState<string | null>(null);

    const selectedUserIds = value.recipientUserIds;

    // بارگذاری اطلاعات کاربران انتخاب‌شده برای نمایش نام آن‌ها.
    useEffect(() => {
        let active = true;
        (async () => {
            if (selectedUserIds.length === 0) {
                if (active) setSelectedUsers([]);
                return;
            }
            try {
                const users = await smsNotificationsService.getUsersByIds(selectedUserIds);
                if (active) setSelectedUsers(users);
            } catch {
                if (active) setSelectedUsers([]);
            }
        })();

        return () => {
            active = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedUserIds.join(',')]);

    // بارگذاری اعضای نقش‌های باز‌شده تا مدیر بتواند افراد را انتخاب کند.
    useEffect(() => {
        let active = true;
        (async () => {
            if (expandedRoles.length === 0) {
                if (active) {
                    setRoleMembers([]);
                    setRoleMembersLoading(false);
                }
                return;
            }
            if (active) setRoleMembersLoading(true);
            try {
                const members = await smsNotificationsService.getUsersByRoles(expandedRoles);
                if (active) setRoleMembers(members);
            } catch {
                if (active) setRoleMembers([]);
            } finally {
                if (active) setRoleMembersLoading(false);
            }
        })();

        return () => {
            active = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [expandedRoles.join(',')]);

    const membersByRole = useMemo(() => {
        const map: Record<string, SmsRecipientCandidate[]> = {};
        expandedRoles.forEach((roleKey) => {
            map[roleKey] = roleMembers.filter((member) =>
                (member.roles ?? []).some((role) => role.toLowerCase() === roleKey.toLowerCase()),
            );
        });
        return map;
    }, [expandedRoles, roleMembers]);

    // پیش‌نمایش زنده گیرندگان نهایی: تجمیع کاربران مشخص و مخاطبان دستی + حذف شماره‌های تکراری.
    const finalRecipients = useMemo(() => {
        const map = new Map<string, { mobile: string; name: string }>();
        const put = (name: string, mobile?: string | null) => {
            const normalized = normalizeMobile(mobile ?? '');
            if (!normalized) return;
            const displayName = (name || '').trim();
            const existing = map.get(normalized);
            if (existing) {
                if (!existing.name && displayName) existing.name = displayName;
                return;
            }
            map.set(normalized, { mobile: normalized, name: displayName });
        };

        selectedUsers.forEach((user) => put(user.displayName, user.mobile));
        value.manualRecipients.forEach((recipient) =>
            put([recipient.firstName, recipient.lastName].filter(Boolean).join(' '), recipient.mobile),
        );

        return Array.from(map.values());
    }, [selectedUsers, value.manualRecipients]);

    const toggleExpanded = (key: string) => {
        setExpandedRoles((prev) =>
            prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
        );
    };

    const runSearch = useCallback(async () => {
        const term = searchTerm.trim();
        if (!term) {
            setSearchResults([]);
            return;
        }
        setSearching(true);
        try {
            const results = await smsNotificationsService.searchUsers(term);
            setSearchResults(results);
        } catch {
            toast.error('جست‌وجوی کاربران انجام نشد.');
        } finally {
            setSearching(false);
        }
    }, [searchTerm]);

    const addUser = (candidate: SmsRecipientCandidate) => {
        if (disabled) return;
        if (value.recipientUserIds.includes(candidate.userId)) return;
        onChange({ recipientUserIds: [...value.recipientUserIds, candidate.userId] });
        setSelectedUsers((prev) =>
            prev.some((u) => u.userId === candidate.userId) ? prev : [...prev, candidate],
        );
    };

    const removeUser = (userId: string) => {
        if (disabled) return;
        onChange({ recipientUserIds: value.recipientUserIds.filter((id) => id !== userId) });
        setSelectedUsers((prev) => prev.filter((u) => u.userId !== userId));
    };

    const resetManualForm = () => {
        setManualForm(emptyManual);
        setEditingIndex(null);
        setManualError(null);
    };

    const saveManual = () => {
        if (disabled) return;
        const mobile = normalizeMobile(manualForm.mobile);
        if (!mobile) {
            setManualError('شماره موبایل معتبر نیست. نمونه صحیح: 09121234567');
            return;
        }

        const duplicated = value.manualRecipients.some(
            (r, idx) => normalizeMobile(r.mobile) === mobile && idx !== editingIndex,
        );
        if (duplicated) {
            setManualError('این شماره موبایل قبلاً در مخاطبان دستی ثبت شده است.');
            return;
        }

        const next: ManualSmsRecipient = {
            firstName: manualForm.firstName.trim(),
            lastName: manualForm.lastName.trim(),
            mobile,
        };

        const list = [...value.manualRecipients];
        if (editingIndex !== null) {
            list[editingIndex] = next;
        } else {
            list.push(next);
        }

        onChange({ manualRecipients: list });
        resetManualForm();
    };

    const editManual = (index: number) => {
        setManualForm({ ...value.manualRecipients[index] });
        setEditingIndex(index);
        setManualError(null);
    };

    const removeManual = (index: number) => {
        if (disabled) return;
        onChange({ manualRecipients: value.manualRecipients.filter((_, i) => i !== index) });
        if (editingIndex === index) resetManualForm();
    };

    const totalCount = value.recipientUserIds.length + value.manualRecipients.length;

    return (
        <div className="space-y-5">
            {/* گروه‌های نقش */}
            <div>
                <div className="mb-2 flex items-center justify-between">
                    <h4 className="text-sm font-bold text-gray-800">{roleTitle}</h4>
                    <span className="text-xs text-gray-500">
                        {value.recipientUserIds.length} کاربر انتخاب‌شده
                    </span>
                </div>
                {roleHint && <p className="mb-2 text-xs text-gray-400">{roleHint}</p>}

                <div className="space-y-2">
                    {roleOptions.map((role) => {
                        const open = expandedRoles.includes(role.key);
                        const members = membersByRole[role.key] ?? [];
                        const selectedInRole = members.filter((member) =>
                            value.recipientUserIds.includes(member.userId),
                        ).length;

                        return (
                            <div
                                key={role.key}
                                className="overflow-hidden rounded-xl border border-gray-200 bg-white"
                            >
                                <button
                                    type="button"
                                    disabled={disabled}
                                    onClick={() => toggleExpanded(role.key)}
                                    className={`flex w-full items-center justify-between px-4 py-2.5 text-right transition ${
                                        open ? 'bg-indigo-50' : 'hover:bg-gray-50'
                                    } ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}
                                >
                                    <span className="flex items-center gap-2 text-sm font-bold text-gray-800">
                                        <ChevronDown
                                            className={`h-4 w-4 text-gray-400 transition-transform ${
                                                open ? 'rotate-180' : ''
                                            }`}
                                        />
                                        {role.label}
                                    </span>
                                    <span className="text-xs text-gray-500">
                                        {selectedInRole > 0 && (
                                            <span className="mr-2 rounded-full bg-indigo-100 px-2 py-0.5 font-bold text-indigo-700">
                                                {selectedInRole} انتخاب‌شده
                                            </span>
                                        )}
                                        {open ? 'بستن' : 'نمایش افراد'}
                                    </span>
                                </button>

                                {open && (
                                    <div className="border-t border-gray-100 p-3">
                                        {roleMembersLoading ? (
                                            <p className="inline-flex items-center gap-2 p-1 text-xs text-gray-400">
                                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                در حال دریافت افراد این نقش...
                                            </p>
                                        ) : members.length === 0 ? (
                                            <p className="p-1 text-xs text-gray-400">
                                                کاربری با این نقش در سیستم یافت نشد.
                                            </p>
                                        ) : (
                                            <div className="space-y-1">
                                                {members.map((member) => {
                                                    const checked = value.recipientUserIds.includes(
                                                        member.userId,
                                                    );
                                                    return (
                                                        <label
                                                            key={member.userId}
                                                            className={`flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-sm transition ${
                                                                checked
                                                                    ? 'bg-indigo-50 ring-1 ring-indigo-200'
                                                                    : 'hover:bg-gray-50'
                                                            } ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}
                                                        >
                                                            <span className="flex items-center gap-2">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={checked}
                                                                    disabled={disabled}
                                                                    onChange={() =>
                                                                        checked
                                                                            ? removeUser(member.userId)
                                                                            : addUser(member)
                                                                    }
                                                                    className="h-4 w-4"
                                                                />
                                                                <span className="font-medium text-gray-700">
                                                                    {member.displayName || 'بدون نام'}
                                                                </span>
                                                            </span>
                                                            <span
                                                                className="text-xs text-gray-400"
                                                                dir="ltr"
                                                            >
                                                                {member.mobile || 'بدون شماره'}
                                                            </span>
                                                        </label>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* کاربران مشخص */}
            <div className="rounded-xl border border-gray-100 bg-gray-50/50 p-4">
                <h4 className="mb-3 flex items-center gap-2 text-sm font-bold text-gray-800">
                    <UserPlus className="h-4 w-4 text-indigo-500" />
                    جست‌وجوی کاربران دیگر
                </h4>

                <div className="flex gap-2">
                    <div className="relative flex-1">
                        <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                        <input
                            type="text"
                            value={searchTerm}
                            disabled={disabled}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    e.preventDefault();
                                    runSearch();
                                }
                            }}
                            placeholder="جست‌وجو بر اساس نام، نام خانوادگی یا شماره موبایل"
                            className="w-full rounded-lg border border-gray-200 bg-white py-2 pr-9 pl-3 text-sm focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                        />
                    </div>
                    <button
                        type="button"
                        onClick={runSearch}
                        disabled={disabled || searching}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-60"
                    >
                        {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                        جست‌وجو
                    </button>
                </div>

                {searchResults.length > 0 && (
                    <div className="mt-3 max-h-52 space-y-1 overflow-y-auto rounded-lg border border-gray-100 bg-white p-2">
                        {searchResults.map((candidate) => {
                            const already = value.recipientUserIds.includes(candidate.userId);
                            return (
                                <div
                                    key={candidate.userId}
                                    className="flex items-center justify-between rounded-md px-2 py-1.5 hover:bg-gray-50"
                                >
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-medium text-gray-800">
                                            {candidate.displayName || 'بدون نام'}
                                        </p>
                                        <p className="text-xs text-gray-400" dir="ltr">
                                            {candidate.mobile || 'بدون شماره'}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        disabled={disabled || already}
                                        onClick={() => addUser(candidate)}
                                        className={`rounded-md px-2 py-1 text-xs font-medium ${
                                            already
                                                ? 'bg-gray-100 text-gray-400'
                                                : 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100'
                                        }`}
                                    >
                                        {already ? 'افزوده شد' : 'افزودن'}
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                )}

                {selectedUsers.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                        {selectedUsers.map((user) => (
                            <span
                                key={user.userId}
                                className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-medium text-gray-700 shadow-sm ring-1 ring-gray-200"
                            >
                                <Check className="h-3.5 w-3.5 text-emerald-500" />
                                {user.displayName || 'کاربر'}
                                <button
                                    type="button"
                                    disabled={disabled}
                                    onClick={() => removeUser(user.userId)}
                                    className="text-gray-400 hover:text-red-500 disabled:opacity-50"
                                >
                                    <X className="h-3.5 w-3.5" />
                                </button>
                            </span>
                        ))}
                    </div>
                )}
            </div>

            {/* مخاطبان دستی */}
            <div className="rounded-xl border border-gray-100 bg-gray-50/50 p-4">
                <h4 className="mb-3 flex items-center gap-2 text-sm font-bold text-gray-800">
                    <Plus className="h-4 w-4 text-emerald-500" />
                    مخاطبان دستی (خارج از سیستم)
                </h4>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                    <input
                        type="text"
                        value={manualForm.firstName}
                        disabled={disabled}
                        onChange={(e) => setManualForm({ ...manualForm, firstName: e.target.value })}
                        placeholder="نام"
                        className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                    />
                    <input
                        type="text"
                        value={manualForm.lastName}
                        disabled={disabled}
                        onChange={(e) => setManualForm({ ...manualForm, lastName: e.target.value })}
                        placeholder="نام خانوادگی"
                        className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                    />
                    <input
                        type="tel"
                        value={manualForm.mobile}
                        disabled={disabled}
                        onChange={(e) => setManualForm({ ...manualForm, mobile: e.target.value })}
                        placeholder="09121234567"
                        dir="ltr"
                        className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                    />
                    <div className="flex gap-2">
                        <button
                            type="button"
                            disabled={disabled}
                            onClick={saveManual}
                            className="flex-1 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:opacity-60"
                        >
                            {editingIndex !== null ? 'ذخیره' : 'افزودن'}
                        </button>
                        {editingIndex !== null && (
                            <button
                                type="button"
                                onClick={resetManualForm}
                                className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-600 hover:bg-gray-50"
                            >
                                انصراف
                            </button>
                        )}
                    </div>
                </div>

                {manualError && <p className="mt-2 text-xs font-medium text-red-500">{manualError}</p>}

                {value.manualRecipients.length > 0 && (
                    <div className="mt-3 space-y-1">
                        {value.manualRecipients.map((recipient, index) => (
                            <div
                                key={`${recipient.mobile}-${index}`}
                                className="flex items-center justify-between rounded-md bg-white px-3 py-2 text-sm shadow-sm ring-1 ring-gray-100"
                            >
                                <div className="min-w-0">
                                    <span className="font-medium text-gray-800">
                                        {[recipient.firstName, recipient.lastName].filter(Boolean).join(' ') ||
                                            'بدون نام'}
                                    </span>
                                    <span className="mr-3 text-xs text-gray-400" dir="ltr">
                                        {recipient.mobile}
                                    </span>
                                </div>
                                <div className="flex items-center gap-1">
                                    <button
                                        type="button"
                                        disabled={disabled}
                                        onClick={() => editManual(index)}
                                        className="rounded-md p-1.5 text-gray-400 hover:bg-gray-100 hover:text-indigo-600 disabled:opacity-50"
                                    >
                                        <Pencil className="h-4 w-4" />
                                    </button>
                                    <button
                                        type="button"
                                        disabled={disabled}
                                        onClick={() => removeManual(index)}
                                        className="rounded-md p-1.5 text-gray-400 hover:bg-gray-100 hover:text-red-500 disabled:opacity-50"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* پیش‌نمایش گیرندگان نهایی */}
            <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-4">
                <div className="mb-2 flex items-center justify-between">
                    <h4 className="text-sm font-bold text-indigo-800">پیش‌نمایش گیرندگان نهایی</h4>
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-indigo-700 ring-1 ring-indigo-200">
                        {finalRecipients.length} گیرنده
                    </span>
                </div>
                <p className="mb-2 text-xs text-indigo-500">
                    شماره‌های تکراری حذف شده‌اند و هر شماره فقط یک پیامک دریافت می‌کند. مجموع انتخاب‌ها:{' '}
                    {totalCount}
                </p>
                {finalRecipients.length === 0 ? (
                    <p className="rounded-lg bg-white px-3 py-2 text-xs text-indigo-400">
                        هنوز گیرنده‌ای انتخاب نشده است.
                    </p>
                ) : (
                    <div className="max-h-48 space-y-1 overflow-y-auto">
                        {finalRecipients.map((recipient) => (
                            <div
                                key={recipient.mobile}
                                className="flex items-center justify-between rounded-md bg-white px-3 py-1.5 text-xs"
                            >
                                <span className="font-medium text-gray-700">
                                    {recipient.name || 'بدون نام'}
                                </span>
                                <span className="text-gray-400" dir="ltr">
                                    {recipient.mobile}
                                </span>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
