export interface ReportCategory {
    id: number;
    code?: string | null;
    title: string;
    order: number;
    isActive: boolean;
    items: ReportItem[];
}

export interface ReportItem {
    id: number;
    categoryId: number;
    title: string;
    defaultValue: string;
    parentId: number | null;
    order: number;
    isActive: boolean;
    code?: string | null;
    scenarioId?: number | null;
    inputType?: string;
    unit?: string | null;
    subItems: ReportItem[];
}

/** سناریوی مراقبتی کتابخانه گزارش پرستاری. */
export interface ReportScenario {
    id: number;
    code: string;
    title: string;
    groupKey: string;
    groupTitle: string;
    order: number;
    isActive: boolean;
    items: ReportItem[];
}

/** گروه بالینی سناریوها. */
export interface ReportScenarioGroup {
    key: string;
    title: string;
    order: number;
    scenarios: ReportScenario[];
}

/** کاتالوگ کامل کتابخانه گزارش پرستاری (دسته‌ها + گروه‌ها). */
export interface NursingReportCatalog {
    categories: ReportCategory[];
    groups: ReportScenarioGroup[];
}

export interface CreateReportCategoryDto {
    title: string;
    order: number;
    isActive?: boolean;
    code?: string;
}

export interface UpdateReportCategoryDto {
    title: string;
    order: number;
    isActive: boolean;
}

export interface CreateReportItemDto {
    categoryId: number;
    title: string;
    defaultValue: string;
    parentId?: number;
    order: number;
    scenarioId?: number;
    inputType?: string;
    unit?: string;
    code?: string;
}

export interface UpdateReportItemDto {
    title: string;
    defaultValue: string;
    order: number;
    isActive: boolean;
    inputType?: string;
    unit?: string;
}

export interface CreateReportScenarioDto {
    title: string;
    groupKey: string;
    groupTitle?: string;
    order: number;
    isActive?: boolean;
    code?: string;
}

export interface UpdateReportScenarioDto {
    title: string;
    groupKey: string;
    groupTitle?: string;
    order: number;
    isActive: boolean;
}

export interface SubmitNursingReportDto {
    careRecipientId: number;
    shift: string;
    content: string;
    items: SubmitReportItemDto[];
}

export interface SubmitReportItemDto {
    itemId: number;
    isChecked: boolean;
    value: string;
}

export interface NursingReportForEditDto {
    id: number;
    careRecipientId: number;
    shift: string;
    content: string;
    items: ReportItemValueDto[];
}

export interface ReportItemValueDto {
    itemId: number;
    isChecked: boolean;
    value: string;
}
