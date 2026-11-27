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
    sendToBale: boolean;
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
    sendToBale: boolean;
}

/** نوع مقصد بله: 0=کانال، 1=گروه */
export type BaleDestinationType = 0 | 1;

export interface BaleNotificationDestination {
    id: number;
    title: string;
    chatId: string;
    type: BaleDestinationType;
    isEnabled: boolean;
}

export interface UpdateBaleNotificationDestination {
    id: number;
    title: string;
    chatId: string;
    type: BaleDestinationType;
    isEnabled: boolean;
}

export interface BaleNotificationSettings {
    hasBotToken: boolean;
    botTokenMasked?: string | null;
    dryRun: boolean;
    destinations: BaleNotificationDestination[];
    updatedAt?: string | null;
}

export interface UpdateBaleNotificationSettings {
    botToken?: string;
    clearBotToken: boolean;
    dryRun: boolean;
    destinations: UpdateBaleNotificationDestination[];
}

export interface BaleNotificationTestResult {
    success: boolean;
    botName?: string | null;
    botUsername?: string | null;
    error?: string | null;
}

/** مقصد کشف‌شده بله به‌همراه شناسه عددی معتبر. */
export interface BaleDiscoveredChat {
    chatId: string;
    title?: string | null;
    username?: string | null;
    type?: string | null;
}

export interface BaleDiscoverChatsResult {
    success: boolean;
    error?: string | null;
    chats: BaleDiscoveredChat[];
}

export interface BaleDestinationTestResult {
    title: string;
    chatId: string;
    success: boolean;
    error?: string | null;
}

export interface BaleTestSendResult {
    success: boolean;
    error?: string | null;
    message: string;
    successCount: number;
    failureCount: number;
    results: BaleDestinationTestResult[];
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

    getBaleSettings: async (): Promise<BaleNotificationSettings> => {
        const response = await axios.get('/admin/sms-notifications/bale-settings');
        return response.data;
    },

    updateBaleSettings: async (data: UpdateBaleNotificationSettings): Promise<BaleNotificationSettings> => {
        const response = await axios.put('/admin/sms-notifications/bale-settings', data);
        return response.data;
    },

    testBaleConnection: async (): Promise<BaleNotificationTestResult> => {
        const response = await axios.post('/admin/sms-notifications/bale-settings/test');
        return response.data;
    },

    discoverBaleChats: async (): Promise<BaleDiscoverChatsResult> => {
        const response = await axios.post('/admin/sms-notifications/bale-settings/discover-chats');
        return response.data;
    },

    sendBaleTest: async (message?: string): Promise<BaleTestSendResult> => {
        const response = await axios.post('/admin/sms-notifications/bale-settings/send-test', { message });
        return response.data;
    },

    getBaleLogs: async (filter: SmsDeliveryLogFilter = {}): Promise<PaginatedSmsLogs> => {
        const response = await axios.get('/admin/sms-notifications/bale-logs', { params: filter });
        return response.data;
    },
};
