import axios from '@/lib/axios';

/** وضعیت ارسال پیامک: 0=موفق، 1=ناموفق، 2=نادیده‌گرفته‌شده، 3=در انتظار */
export type SmsDeliveryStatus = 0 | 1 | 2 | 3;

export interface ManualSmsRecipient {
    firstName: string;
    lastName: string;
    mobile: string;
}

export interface SmsRoleOption {
    key: string;
    label: string;
}

export interface SmsTemplateVariable {
    key: string;
    description: string;
    sampleValue: string;
}

export interface SmsNotificationRule {
    eventKey: string;
    displayName: string;
    description: string;
    isEnabled: boolean;
    smsTemplate: string;
    recipientRoles: string[];
    recipientUserIds: string[];
    manualRecipients: ManualSmsRecipient[];
    triggerRoles: string[];
    maxRecipients: number;
    supportsTriggerRoles: boolean;
    variables: SmsTemplateVariable[];
    updatedAt: string;
    updatedByUserId?: string | null;
}

export interface UpdateSmsNotificationRule {
    isEnabled: boolean;
    smsTemplate: string;
    recipientRoles: string[];
    recipientUserIds: string[];
    manualRecipients: ManualSmsRecipient[];
    triggerRoles: string[];
    maxRecipients: number;
}

export interface SmsNotificationMetadata {
    recipientRoleOptions: SmsRoleOption[];
    registrationRoleOptions: SmsRoleOption[];
    smsConfigured: boolean;
    smsProvider: string;
}

export interface SmsRecipientCandidate {
    userId: string;
    displayName: string;
    mobile?: string | null;
    roles: string[];
}

export interface SmsResolvedRecipient {
    mobile: string;
    displayName?: string | null;
    userId?: string | null;
    source: string;
    isValid: boolean;
}

export interface SmsDeliveryLog {
    id: number;
    createdAtUtc: string;
    eventKey: string;
    eventDisplayName: string;
    status: SmsDeliveryStatus;
    provider: string;
    recipient: string;
    recipientName?: string | null;
    message: string;
    errorMessage?: string | null;
    referenceId?: string | null;
    recipientUserId?: string | null;
}

export interface SmsDeliveryLogFilter {
    eventKey?: string;
    mobile?: string;
    status?: SmsDeliveryStatus;
    from?: string;
    to?: string;
    pageNumber?: number;
    pageSize?: number;
}

export interface PaginatedSmsLogs {
    items: SmsDeliveryLog[];
    totalCount: number;
    pageNumber: number;
    pageSize: number;
}

export const smsNotificationsService = {
    getMetadata: async (): Promise<SmsNotificationMetadata> => {
        const response = await axios.get('/admin/sms-notifications/metadata');
        return response.data;
    },

    getRules: async (): Promise<SmsNotificationRule[]> => {
        const response = await axios.get('/admin/sms-notifications/rules');
        return response.data;
    },

    getRule: async (eventKey: string): Promise<SmsNotificationRule> => {
        const response = await axios.get(`/admin/sms-notifications/rules/${eventKey}`);
        return response.data;
    },

    updateRule: async (eventKey: string, data: UpdateSmsNotificationRule): Promise<SmsNotificationRule> => {
        const response = await axios.put(`/admin/sms-notifications/rules/${eventKey}`, data);
        return response.data;
    },

    getResolvedRecipients: async (eventKey: string): Promise<SmsResolvedRecipient[]> => {
        const response = await axios.get(`/admin/sms-notifications/rules/${eventKey}/recipients`);
        return response.data;
    },

    searchUsers: async (query: string, take = 20): Promise<SmsRecipientCandidate[]> => {
        const response = await axios.get('/admin/sms-notifications/users', {
            params: { query, take },
        });
        return response.data;
    },

    getUsersByIds: async (ids: string[]): Promise<SmsRecipientCandidate[]> => {
        if (ids.length === 0) return [];
        const response = await axios.get('/admin/sms-notifications/users/by-ids', {
            params: { ids: ids.join(',') },
        });
        return response.data;
    },

    getUsersByRoles: async (roles: string[]): Promise<SmsRecipientCandidate[]> => {
        if (roles.length === 0) return [];
        const response = await axios.get('/admin/sms-notifications/users/by-roles', {
            params: { roles: roles.join(',') },
        });
        return response.data;
    },

    getLogs: async (filter: SmsDeliveryLogFilter = {}): Promise<PaginatedSmsLogs> => {
        const response = await axios.get('/admin/sms-notifications/logs', { params: filter });
        return response.data;
    },
};
