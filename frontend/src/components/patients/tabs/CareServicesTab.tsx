import { useEffect, useState } from 'react';
import { patientService } from '@/services/patient.service';
import { userService, UserListDto } from '@/services/user.service';
import { serviceCatalogService } from '@/services/service-catalog.service';
import { serviceReminderService, ServiceReminder } from '@/services/service-reminder.service';
import { serviceNotificationTemplateService } from '@/services/service-notification-template.service';
import { CareService } from '@/types/patient';
import { ServiceDefinition, CareServiceStatus, ServiceCategory } from '@/types/service';
import {
  CustomServiceNotificationDto,
  ServiceNotificationRecipientDto,
  ServiceNotificationTemplateDto,
  ServiceNotificationChannel,
  ServiceNotificationRecipientType,
  ServiceNotificationRecordDto,
  ServiceNotificationStatus,
} from '@/types/patient-service';
import { useForm, Controller } from 'react-hook-form';
import toast from 'react-hot-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import { careServiceFormSchema, CareServiceFormValues } from '@/components/patients/CareServiceFormSchema';
import DatePicker from 'react-multi-date-picker';
import persian from 'react-date-object/calendars/persian';
import persian_fa from 'react-date-object/locales/persian_fa';
import { parse as jalaliParse, isValid as jalaliIsValid } from 'date-fns-jalali';
import { Plus, CheckCircle, Clock, XCircle, AlertCircle, Bell, Calendar, ChevronDown, Shield, Users, User, Mail, MessageSquare, Smartphone, Trash2, Save, X } from 'lucide-react';
import ServiceReminderForm from '../ServiceReminderForm';
import {
  createHubConnection,
  isRealtimeEnabled,
  reportSignalRError,
  stopHubConnectionSafely,
} from '@/lib/network';

function normalizeDigits(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[۰-۹]/g, (digit) =>
      String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit))
  );
}

export default function CareServicesTab({ patientId }: { patientId: number }) {
  const [services, setServices] = useState<CareService[]>([]);
  const [reminders, setReminders] = useState<ServiceReminder[]>([]);
  const [definitions, setDefinitions] = useState<ServiceDefinition[]>([]);
  const [performers, setPerformers] = useState<UserListDto[]>([]);
  const [performerSearch, setPerformerSearch] = useState('');
  const [isPerformerOpen, setIsPerformerOpen] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingService, setEditingService] = useState<CareService | null>(null);
  const [isReminderFormOpen, setIsReminderFormOpen] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState<'history' | 'reminders'>('history');
  const [customNotifications, setCustomNotifications] = useState<CustomServiceNotificationDto[]>([]);
  const [templates, setTemplates] = useState<ServiceNotificationTemplateDto[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<number | ''>('');
  const [savingTemplateIndex, setSavingTemplateIndex] = useState<number | null>(null);
  const [templateName, setTemplateName] = useState('');

  const {
    register,
    handleSubmit,
    control,
    watch,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CareServiceFormValues>({
    resolver: zodResolver(careServiceFormSchema),
    defaultValues: {
      performedAt: new Date().toISOString(),
      // Ensure time is in HH:mm format (24-hour)
      time: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
      reminderEnabled: false,
      reminderDayBefore: true,
      reminderHoursBefore: 3,
      smsToPatient: false,
      smsToSupervisor: false,
      smsToAdmin: false,
      smsToPerformer: true,
      inAppToPatient: false,
      inAppToSupervisor: true,
      inAppToAdmin: false,
      inAppToPerformer: true,
    }
  });

  const reminderEnabled = watch('reminderEnabled');

  useEffect(() => {
    fetchData();

    if (!patientId || !isRealtimeEnabled()) return;

    const connection = createHubConnection({
        hubPath: '/serviceHub',
    });
    let isActive = true;
    let startPromise: Promise<void> | null = null;

    const startConnection = async () => {
        try {
            startPromise = connection.start();
            await startPromise;
            if (!isActive) {
                await stopHubConnectionSafely(connection);
                return;
            }

            await connection.invoke("JoinPatientGroup", patientId.toString());
            
            connection.on("ReceiveServiceUpdate", () => {
                fetchData();
            });
        } catch (err) {
            if (isActive) {
                reportSignalRError("SignalR service connection error", err);
            }
        } finally {
            startPromise = null;
        }
    };
    
    void startConnection();

    return () => {
        isActive = false;
        connection.off("ReceiveServiceUpdate");
        void stopHubConnectionSafely(connection, startPromise);
    };
  }, [patientId]);

  const fetchData = async () => {
    try {
      const [servicesData, definitionsData, remindersData, usersData, templatesData] = await Promise.all([
        patientService.getServices(patientId),
        serviceCatalogService.getAll(),
        serviceReminderService.getAll(patientId),
        userService.getUsers({ pageNumber: 1, pageSize: 100, isActive: true }),
        serviceNotificationTemplateService.getAll(true).catch(() => [] as ServiceNotificationTemplateDto[])
      ]);
      setServices(servicesData);
      setDefinitions(definitionsData.filter(d => d.isActive));
      setReminders(remindersData);
      setPerformers(usersData.items);
      setTemplates(templatesData);
    } catch (error) {
      console.error(error);
      setServices([]);
      setDefinitions([]);
      setReminders([]);
      setPerformers([]);
      setTemplates([]);
    }
  };

  const handleEdit = (service: CareService) => {
    // Check if service is in the future
    if (new Date(service.performedAt) <= new Date()) {
        return; // Silent return or show toast? User said "services that haven't reached due date yet"
    }

    setEditingService(service);
    setIsFormOpen(true);
    
    // Populate form
    setValue('serviceDefinitionId', service.serviceDefinitionId); // Note: Make sure serviceDefinitionId is available on CareService type
    setValue('performedAt', service.performedAt);
    
    const timeStr = new Date(service.performedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    setValue('time', timeStr);
    
    setValue('description', service.description || '');
    setValue('notes', service.notes || '');
    setValue('performerId', service.performerId || undefined);
    
    if (service.performerId) {
        const performer = performers.find(p => p.id === service.performerId);
        if (performer) {
            setPerformerSearch(`${performer.firstName} ${performer.lastName}`);
        } else {
             setPerformerSearch('');
        }
    } else {
        setPerformerSearch('');
    }
  };

  const onSubmit = async (data: CareServiceFormValues) => {
    try {
      // Combine Date and Time
      const datePart = new Date(data.performedAt);
      // data.time format is expected to be HH:mm from TimePicker or manual input
      // If it comes from DatePicker as Date object, handle it. But we used string in schema.
      // TimePicker usually returns DateObject or string depending on config.
      // Let's assume string HH:mm for now as per schema.
      
      let hours = 0, minutes = 0;
      // data.time should be "HH:mm" string from input[type=time]
      if (typeof data.time === 'string' && data.time.includes(':')) {
          [hours, minutes] = data.time.split(':').map(Number);
      } else {
          // Fallback if empty or invalid, though required by schema
          const now = new Date();
          hours = now.getHours();
          minutes = now.getMinutes();
      }

      datePart.setHours(hours, minutes, 0, 0);
      
      // Adjust for timezone if needed, but usually Date object handles local time.
      // However, we want to send ISO string.
      const finalDateTime = datePart.toISOString();

      const payload = {
        careRecipientId: patientId,
        serviceDefinitionId: data.serviceDefinitionId,
        performedAt: finalDateTime,
        startTime: undefined,
        endTime: undefined,
        description: data.description || '',
        notes: data.notes || '',
        performerId: data.performerId || undefined,
        status: editingService ? editingService.status : CareServiceStatus.Planned,
        reminderOptions: data.reminderEnabled ? {
          enabled: true,
          dayBefore: data.reminderDayBefore ?? true,
          hoursBefore: (data.reminderHoursBefore ?? 0) > 0 ? data.reminderHoursBefore : null,
          note: data.reminderNote || '',
          smsToPatient: data.smsToPatient ?? false,
          smsToSupervisor: data.smsToSupervisor ?? false,
          smsToAdmin: data.smsToAdmin ?? false,
          smsToPerformer: data.smsToPerformer ?? false,
          inAppToPatient: data.inAppToPatient ?? false,
          inAppToSupervisor: data.inAppToSupervisor ?? false,
          inAppToAdmin: data.inAppToAdmin ?? false,
          inAppToPerformer: data.inAppToPerformer ?? false,
        } : undefined,
        customNotifications: customNotifications.length > 0 ? customNotifications : undefined
      };

      if (editingService) {
        await patientService.updateService(editingService.id, payload);
      } else {
        await patientService.addService(payload);
      }

      setIsFormOpen(false);
      reset({
          performedAt: new Date().toISOString(),
          time: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
      });
      setEditingService(null);
      setPerformerSearch('');
      setCustomNotifications([]);
      setSelectedTemplateId('');
      fetchData();
    } catch (error) {
      console.error("Error saving service", error);
      const serverMessage = (error as any)?.response?.data?.error;
      alert(serverMessage || "خطا در ثبت خدمت. لطفاً مجدداً تلاش کنید.");
    }
  };

  const getStatusBadge = (status: CareServiceStatus) => {
    switch (status) {
      case CareServiceStatus.Completed:
        return <span className="flex items-center text-green-600 text-xs bg-green-50 px-2 py-1 rounded-full"><CheckCircle className="w-3 h-3 ml-1" /> انجام شده</span>;
      case CareServiceStatus.Planned:
        return <span className="flex items-center text-blue-600 text-xs bg-blue-50 px-2 py-1 rounded-full"><Clock className="w-3 h-3 ml-1" /> برنامه‌ریزی شده</span>;
      case CareServiceStatus.Canceled:
        return <span className="flex items-center text-red-600 text-xs bg-red-50 px-2 py-1 rounded-full"><XCircle className="w-3 h-3 ml-1" /> لغو شده</span>;
      default:
        return null;
    }
  };

  const getChannelLabel = (channel: ServiceNotificationChannel) => {
    switch (channel) {
      case ServiceNotificationChannel.Sms: return 'پیامک';
      case ServiceNotificationChannel.Email: return 'ایمیل';
      case ServiceNotificationChannel.InApp: return 'اعلان داخل برنامه';
      case ServiceNotificationChannel.Push: return 'نوتیف پوش';
      default: return 'نامشخص';
    }
  };

  const getChannelIcon = (channel: ServiceNotificationChannel) => {
    switch (channel) {
      case ServiceNotificationChannel.Sms: return <Smartphone className="w-4 h-4" />;
      case ServiceNotificationChannel.Email: return <Mail className="w-4 h-4" />;
      case ServiceNotificationChannel.InApp:
      case ServiceNotificationChannel.Push: return <MessageSquare className="w-4 h-4" />;
      default: return <Bell className="w-4 h-4" />;
    }
  };

  const addCustomNotification = (channel: ServiceNotificationChannel) => {
    setCustomNotifications(prev => [...prev, {
      channel,
      title: '',
      emailSubject: channel === ServiceNotificationChannel.Email ? '' : undefined,
      message: '',
      recipients: [],
      scheduledSendAt: undefined,
    }]);
  };

  const removeCustomNotification = (index: number) => {
    setCustomNotifications(prev => prev.filter((_, i) => i !== index));
  };

  const updateCustomNotification = (index: number, patch: Partial<CustomServiceNotificationDto>) => {
    setCustomNotifications(prev => prev.map((n, i) => i === index ? { ...n, ...patch } : n));
  };

  const addRecipient = (notifIndex: number) => {
    setCustomNotifications(prev => prev.map((n, i) => i === notifIndex
      ? { ...n, recipients: [...n.recipients, { name: '', role: '', phoneNumber: '', email: '', userId: undefined, recipientType: ServiceNotificationRecipientType.Other }] }
      : n));
  };

  const removeRecipient = (notifIndex: number, recIndex: number) => {
    setCustomNotifications(prev => prev.map((n, i) => i === notifIndex
      ? { ...n, recipients: n.recipients.filter((_, j) => j !== recIndex) }
      : n));
  };

  const updateRecipient = (notifIndex: number, recIndex: number, patch: Partial<ServiceNotificationRecipientDto>) => {
    setCustomNotifications(prev => prev.map((n, i) => i === notifIndex
      ? { ...n, recipients: n.recipients.map((r, j) => j === recIndex ? { ...r, ...patch } : r) }
      : n));
  };

  const loadTemplate = (templateId: number) => {
    const tpl = templates.find(t => t.id === templateId);
    if (!tpl) return;
    setCustomNotifications(prev => [...prev, {
      channel: tpl.channel,
      title: tpl.title,
      emailSubject: tpl.emailSubject ?? undefined,
      message: tpl.message,
      recipients: tpl.recipients.map(r => ({
        name: r.name,
        role: r.role ?? undefined,
        phoneNumber: r.phoneNumber ?? undefined,
        email: r.email ?? undefined,
        userId: r.userId ?? undefined,
        recipientType: r.recipientType,
      })),
      scheduledSendAt: undefined,
    }]);
    setSelectedTemplateId('');
  };

  const handleSaveAsTemplate = async (notifIndex: number) => {
    const notif = customNotifications[notifIndex];
    if (!notif) return;
    const name = templateName.trim();
    if (!name) {
      toast.error('نام الگو را وارد کنید.');
      return;
    }
    if (!notif.title?.trim() || !notif.message?.trim()) {
      toast.error('عنوان و متن اعلان برای ذخیره الگو الزامی است.');
      return;
    }
    try {
      await serviceNotificationTemplateService.create({
        name,
        channel: notif.channel,
        title: notif.title ?? '',
        message: notif.message ?? '',
        emailSubject: notif.emailSubject ?? null,
        isActive: true,
        recipients: notif.recipients.map(r => ({
          name: r.name,
          role: r.role ?? null,
          phoneNumber: r.phoneNumber ?? null,
          email: r.email ?? null,
          userId: r.userId ?? null,
          recipientType: r.recipientType,
        })),
      });
      toast.success('الگوی اعلان با موفقیت ذخیره شد.');
      const refreshed = await serviceNotificationTemplateService.getAll(true).catch(() => [] as ServiceNotificationTemplateDto[]);
      setTemplates(refreshed);
      setTemplateName('');
      setSavingTemplateIndex(null);
    } catch {
      toast.error('ذخیره الگو ناموفق بود.');
    }
  };

  const ReminderTimeline = () => (
    <div className="relative border-r border-gray-200 mr-4 space-y-8 py-4">
        {reminders.length === 0 ? (
             <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border border-dashed border-gray-300 ml-4">
                هنوز یادآوری تنظیم نشده است.
            </div>
        ) : (
            reminders.map((reminder) => {
                const isPast = new Date(reminder.scheduledTime) < new Date();
                const statusColor = reminder.isSent ? 'bg-green-500' : isPast ? 'bg-red-500' : 'bg-blue-500';
                
                return (
                    <div key={reminder.id} className="relative">
                        {/* Timeline Dot */}
                        <div className={`absolute -right-1.5 top-4 w-3 h-3 rounded-full ${statusColor} ring-4 ring-white`}></div>
                        
                        {/* Content Card */}
                        <div className="mr-6 bg-white border border-gray-100 rounded-xl shadow-sm hover:shadow-md transition-shadow p-4 relative overflow-hidden">
                            <div className={`absolute top-0 right-0 w-1 h-full ${statusColor}`}></div>
                            
                            <div className="flex justify-between items-start mb-2">
                                <h4 className="font-bold text-gray-800">{reminder.serviceTitle}</h4>
                                <span className={`text-xs px-2 py-1 rounded-full ${reminder.isSent ? 'bg-green-50 text-green-700' : isPast ? 'bg-red-50 text-red-700' : 'bg-blue-50 text-blue-700'}`}>
                                    {reminder.isSent ? 'ارسال شده' : isPast ? 'سررسید شده' : 'در انتظار'}
                                </span>
                            </div>
                            
                            <div className="flex items-center text-gray-500 text-sm mb-3">
                                <Calendar className="w-4 h-4 ml-2" />
                                {new Date(reminder.scheduledTime).toLocaleDateString('fa-IR')} 
                                <span className="mx-2">|</span>
                                <Clock className="w-4 h-4 ml-2" />
                                {new Date(reminder.scheduledTime).toLocaleTimeString('fa-IR', {hour: '2-digit', minute:'2-digit'})}
                            </div>
                            
                            {reminder.note && (
                                <p className="text-sm text-gray-600 bg-gray-50 p-2 rounded mb-3">
                                    {reminder.note}
                                </p>
                            )}
                            
                            <div className="flex gap-2 text-xs text-gray-400 border-t pt-2">
                                <span>گیرندگان:</span>
                                {reminder.notifyPatient && <span className="bg-gray-100 px-2 rounded">بیمار</span>}
                                {reminder.notifyAdmin && <span className="bg-gray-100 px-2 rounded">ادمین</span>}
                                {reminder.notifySupervisor && <span className="bg-gray-100 px-2 rounded">سوپروایزر</span>}
                            </div>
                        </div>
                    </div>
                );
            })
        )}
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Sub Tabs */}
      <div className="flex border-b">
        <button 
            className={`pb-3 px-4 font-medium transition-colors relative ${activeSubTab === 'history' ? 'text-teal-600' : 'text-gray-500 hover:text-gray-700'}`}
            onClick={() => setActiveSubTab('history')}
        >
            تاریخچه خدمات
            {activeSubTab === 'history' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-teal-600"></div>}
        </button>
        <button 
            className={`pb-3 px-4 font-medium transition-colors relative ${activeSubTab === 'reminders' ? 'text-teal-600' : 'text-gray-500 hover:text-gray-700'}`}
            onClick={() => setActiveSubTab('reminders')}
        >
            یادآوری‌ها
            {activeSubTab === 'reminders' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-teal-600"></div>}
        </button>
      </div>

      <div className="flex justify-between items-center">
        <h3 className="font-bold text-lg text-gray-800">
            {activeSubTab === 'history' ? 'خدمات انجام شده' : 'برنامه زمان‌بندی و یادآوری‌ها'}
        </h3>
        
        {activeSubTab === 'history' ? (
            <button 
                onClick={() => {
                    setIsFormOpen(!isFormOpen);
                    if (!isFormOpen) {
                        setEditingService(null);
                        reset({
                            performedAt: new Date().toISOString(),
                            time: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
                        });
                        setPerformerSearch('');
                    }
                }}
                className="bg-teal-600 text-white px-4 py-2 rounded-lg text-sm flex items-center hover:bg-teal-700 transition-colors"
            >
                <Plus className="w-4 h-4 ml-2" />
                {isFormOpen ? 'بستن فرم' : 'ثبت خدمت جدید'}
            </button>
        ) : (
            <button 
                onClick={() => setIsReminderFormOpen(true)}
                className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm flex items-center hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-200"
            >
                <Bell className="w-4 h-4 ml-2" />
                تنظیم یادآور جدید
            </button>
        )}
      </div>

      {/* Reminder Form Modal */}
      {isReminderFormOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 animate-fade-in">
            <ServiceReminderForm 
                patientId={patientId}
                definitions={definitions}
                onSuccess={() => { setIsReminderFormOpen(false); fetchData(); }}
                onCancel={() => setIsReminderFormOpen(false)}
            />
        </div>
      )}

      {/* Service History Form */}
      {isFormOpen && activeSubTab === 'history' && (
        <div className="bg-gray-50 p-6 rounded-xl border border-gray-200 shadow-sm animate-in fade-in slide-in-from-top-4 duration-300">
            <h4 className="font-bold text-gray-700 mb-4 border-b pb-2">فرم ثبت خدمت</h4>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">نوع خدمت</label>
                        <select 
                            {...register('serviceDefinitionId', { valueAsNumber: true })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-teal-500 focus:border-teal-500"
                        >
                            <option value="">انتخاب کنید...</option>
                            {definitions.map(d => (
                                <option key={d.id} value={d.id}>{d.title}</option>
                            ))}
                        </select>
                        {errors.serviceDefinitionId && <p className="text-red-500 text-xs mt-1">{errors.serviceDefinitionId.message}</p>}
                    </div>

                 <div>
  <label className="block text-sm font-medium text-gray-700 mb-1">
    تاریخ انجام
  </label>

  <Controller
    control={control}
    name="performedAt"
    render={({ field }) => (
      <DatePicker
        value={field.value ? new Date(field.value) : new Date()}
        onChange={(rawDate: any) => {
          // ========== PROJECT STANDARD: Same algorithm as syncGregorianFromJalaliDate in admin/guest-requests ==========
          // Step 1: Handle both [DateObject] array and single DateObject
          const dateObj = Array.isArray(rawDate) ? rawDate[0] : rawDate;
          if (!dateObj) { field.onChange(''); return; }

          try {
            // Step 2: Format DateObj to JALALI display string "1404/06/11"
            let jalaliDisplay: string;
            if (typeof dateObj.format === 'function') {
              jalaliDisplay = dateObj.format('YYYY/MM/DD');
            } else {
              const y = dateObj.year;
              const m = dateObj.month?.number || dateObj.month;
              const d = dateObj.day;
              if (!y || !m || !d) { field.onChange(''); return; }
              jalaliDisplay = `${y}/${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')}`;
            }

            // Step 3: Convert Jalali display string → CORRECT Gregorian native Date
            // Using date-fns-jalali jalaliParse (PROJECT-WIDE STANDARD per guest-requests page)
            const baseDate = new Date();
            const jalaliDisplayNormalized = normalizeDigits(jalaliDisplay);
            const parsedGregorianDate = jalaliParse(jalaliDisplayNormalized, 'yyyy/MM/dd', baseDate);
            if (!jalaliIsValid(parsedGregorianDate)) {
              console.error('[CareServicesTab performedAt] Invalid Jalali date parsed:', jalaliDisplayNormalized, '(original:', jalaliDisplay, ')');
              field.onChange('');
              return;
            }

            // Step 4: Gregorian native Date now has correct year (2025). Emit ISO 8601.
            field.onChange(parsedGregorianDate.toISOString());
            field.onBlur?.();

            console.log('[CareServicesTab performedAt] Jalali=', jalaliDisplay, '→ GregorianISO=', parsedGregorianDate.toISOString());
          } catch (e) {
            console.error('[CareServicesTab performedAt] DatePicker conversion error:', e);
            field.onChange('');
          }
        }}
        calendar={persian}
        locale={persian_fa}
        calendarPosition="bottom-right"
        inputClass="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-teal-500 focus:border-teal-500 text-center"
        containerStyle={{ width: "100%" }}
      />
    )}
  />

  {errors.performedAt && (
    <p className="text-red-500 text-xs mt-1">
      {errors.performedAt.message}
    </p>
  )}
</div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">ساعت انجام</label>
                        <div className="relative">
                            <input
                                type="time"
                                {...register('time')}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-teal-500 focus:border-teal-500 text-center font-mono"
                                style={{ direction: 'ltr' }}
                            />
                            <Clock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                        </div>
                        {errors.time && <p className="text-red-500 text-xs mt-1">{errors.time.message}</p>}
                    </div>
                </div>
                
                <div className="relative">
                    <label className="block text-sm font-medium text-gray-700 mb-1">پرستار/مسئول (اختیاری)</label>
                    <Controller
                        control={control}
                        name="performerId"
                        render={({ field: { onChange, value } }) => {
                            const selectedUser = performers.find(u => u.id === value);
                            
                            return (
                                <div className="relative">
                                    <input
                                        type="text"
                                        className="w-full pr-3 pl-10 py-2 border border-gray-300 rounded-lg focus:ring-teal-500 focus:border-teal-500"
                                        placeholder="جستجو و انتخاب..."
                                        value={isPerformerOpen ? performerSearch : (selectedUser ? `${selectedUser.firstName} ${selectedUser.lastName}` : performerSearch)}
                                        onChange={(e) => {
                                            setPerformerSearch(e.target.value);
                                            setIsPerformerOpen(true);
                                            if (!e.target.value) onChange(undefined);
                                        }}
                                        onFocus={() => {
                                            setIsPerformerOpen(true);
                                            if (selectedUser) setPerformerSearch(`${selectedUser.firstName} ${selectedUser.lastName}`);
                                        }}
                                        onBlur={() => {
                                            setTimeout(() => setIsPerformerOpen(false), 200);
                                        }}
                                    />
                                    <ChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                                    
                                    {isPerformerOpen && (
                                        <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                                            {performers.filter(u => 
                                                `${u.firstName} ${u.lastName} ${u.role}`.includes(performerSearch)
                                            ).map(u => (
                                                <div
                                                    key={u.id}
                                                    className="px-4 py-2 hover:bg-teal-50 cursor-pointer text-sm border-b last:border-0"
                                                    onMouseDown={(e) => {
                                                        e.preventDefault();
                                                        onChange(u.id);
                                                        setPerformerSearch(`${u.firstName} ${u.lastName}`);
                                                        setIsPerformerOpen(false);
                                                    }}
                                                >
                                                    <div className="font-medium text-gray-800">{u.firstName} {u.lastName}</div>
                                                    <div className="text-xs text-gray-500">{u.role}</div>
                                                </div>
                                            ))}
                                            {performers.filter(u => `${u.firstName} ${u.lastName} ${u.role}`.includes(performerSearch)).length === 0 && (
                                                <div className="px-4 py-2 text-sm text-gray-500">کاربری یافت نشد</div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            );
                        }}
                    />
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">توضیحات</label>
                    <textarea 
                        {...register('description')}
                        rows={2}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-teal-500 focus:border-teal-500"
                        placeholder="توضیحات تکمیلی..."
                    />
                </div>

                <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
                    <div className="bg-gradient-to-r from-teal-600 to-teal-500 px-4 py-3 flex items-center justify-between text-white">
                        <div className="flex items-center gap-2">
                            <div className="bg-white/20 p-2 rounded-lg backdrop-blur-sm">
                                <Bell className="w-4 h-4" />
                            </div>
                            <div>
                                <div className="text-sm font-black">تنظیم یادآور</div>
                                <div className="text-[11px] text-teal-100">گیرندگان و کانال ارسال</div>
                            </div>
                        </div>
                        <label className="inline-flex items-center gap-2 text-xs font-black">
                            <input type="checkbox" {...register('reminderEnabled')} className="w-4 h-4" />
                            فعال
                        </label>
                    </div>

                    <div className={`p-4 space-y-4 ${!reminderEnabled ? 'opacity-60 pointer-events-none' : ''}`}>
                        <div className="grid grid-cols-2 gap-4">
                            <label className="flex items-center gap-2 text-xs font-bold text-gray-700">
                                <input type="checkbox" {...register('reminderDayBefore')} className="w-4 h-4" />
                                یک روز قبل
                            </label>
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-gray-700">چند ساعت قبل</span>
                                <input
                                    type="number"
                                    min={0}
                                    max={168}
                                    {...register('reminderHoursBefore', { valueAsNumber: true })}
                                    className="w-20 px-3 py-2 bg-gray-50 rounded-xl text-sm font-bold text-center"
                                />
                            </div>
                        </div>

                        <div>
                            <div className="text-xs font-black text-gray-800 mb-2">گیرندگان پیامک</div>
                            <div className="flex flex-wrap gap-3">
                                <div onClick={() => setValue('smsToPatient', !(watch('smsToPatient') ?? false))} className={`cursor-pointer flex items-center gap-2 px-4 py-2 rounded-full border transition-all ${(watch('smsToPatient') ?? false) ? 'bg-teal-50 border-teal-200 text-teal-700' : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'}`}>
                                    <User className="w-4 h-4" />
                                    <span className="text-sm font-medium">بیمار/خانواده</span>
                                </div>
                                <div onClick={() => setValue('smsToSupervisor', !(watch('smsToSupervisor') ?? false))} className={`cursor-pointer flex items-center gap-2 px-4 py-2 rounded-full border transition-all ${(watch('smsToSupervisor') ?? false) ? 'bg-teal-50 border-teal-200 text-teal-700' : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'}`}>
                                    <Users className="w-4 h-4" />
                                    <span className="text-sm font-medium">سوپروایزر</span>
                                </div>
                                <div onClick={() => setValue('smsToPerformer', !(watch('smsToPerformer') ?? false))} className={`cursor-pointer flex items-center gap-2 px-4 py-2 rounded-full border transition-all ${(watch('smsToPerformer') ?? false) ? 'bg-teal-50 border-teal-200 text-teal-700' : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'}`}>
                                    <User className="w-4 h-4" />
                                    <span className="text-sm font-medium">انجام‌دهنده</span>
                                </div>
                                <div onClick={() => setValue('smsToAdmin', !(watch('smsToAdmin') ?? false))} className={`cursor-pointer flex items-center gap-2 px-4 py-2 rounded-full border transition-all ${(watch('smsToAdmin') ?? false) ? 'bg-teal-50 border-teal-200 text-teal-700' : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'}`}>
                                    <Shield className="w-4 h-4" />
                                    <span className="text-sm font-medium">ادمین</span>
                                </div>
                            </div>
                        </div>

                        <div>
                            <div className="text-xs font-black text-gray-800 mb-2">گیرندگان نوتیف داخل اپ</div>
                            <div className="flex flex-wrap gap-3">
                                <div onClick={() => setValue('inAppToPatient', !(watch('inAppToPatient') ?? false))} className={`cursor-pointer flex items-center gap-2 px-4 py-2 rounded-full border transition-all ${(watch('inAppToPatient') ?? false) ? 'bg-teal-50 border-teal-200 text-teal-700' : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'}`}>
                                    <User className="w-4 h-4" />
                                    <span className="text-sm font-medium">بیمار/خانواده</span>
                                </div>
                                <div onClick={() => setValue('inAppToSupervisor', !(watch('inAppToSupervisor') ?? false))} className={`cursor-pointer flex items-center gap-2 px-4 py-2 rounded-full border transition-all ${(watch('inAppToSupervisor') ?? false) ? 'bg-teal-50 border-teal-200 text-teal-700' : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'}`}>
                                    <Users className="w-4 h-4" />
                                    <span className="text-sm font-medium">سوپروایزر</span>
                                </div>
                                <div onClick={() => setValue('inAppToPerformer', !(watch('inAppToPerformer') ?? false))} className={`cursor-pointer flex items-center gap-2 px-4 py-2 rounded-full border transition-all ${(watch('inAppToPerformer') ?? false) ? 'bg-teal-50 border-teal-200 text-teal-700' : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'}`}>
                                    <User className="w-4 h-4" />
                                    <span className="text-sm font-medium">انجام‌دهنده</span>
                                </div>
                                <div onClick={() => setValue('inAppToAdmin', !(watch('inAppToAdmin') ?? false))} className={`cursor-pointer flex items-center gap-2 px-4 py-2 rounded-full border transition-all ${(watch('inAppToAdmin') ?? false) ? 'bg-teal-50 border-teal-200 text-teal-700' : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'}`}>
                                    <Shield className="w-4 h-4" />
                                    <span className="text-sm font-medium">ادمین</span>
                                </div>
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-black text-gray-800 mb-2">متن یادآور (اختیاری)</label>
                            <input
                                type="text"
                                {...register('reminderNote')}
                                className="w-full px-4 py-3 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-teal-500 text-sm font-medium"
                                placeholder="مثلاً: لطفاً قبل از مراجعه تماس بگیرید"
                            />
                        </div>
                    </div>
                </div>

                {/* ===== Custom Multi-Recipient Notifications ===== */}
                <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
                    <div className="bg-gradient-to-r from-indigo-600 to-purple-600 px-4 py-3 flex items-center justify-between text-white">
                        <div className="flex items-center gap-2">
                            <div className="bg-white/20 p-2 rounded-lg backdrop-blur-sm">
                                <Bell className="w-4 h-4" />
                            </div>
                            <div>
                                <div className="text-sm font-black">اعلان‌های دلخواه چندگیرنده‌ای</div>
                                <div className="text-[11px] text-indigo-100">پیامک، ایمیل و اعلان داخل برنامه</div>
                            </div>
                        </div>
                    </div>

                    <div className="p-4 space-y-4">
                        {/* Template loader */}
                        {templates.length > 0 && (
                            <div className="flex items-center gap-2">
                                <select
                                    value={selectedTemplateId}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        if (val) loadTemplate(Number(val));
                                    }}
                                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-indigo-500 focus:border-indigo-500"
                                >
                                    <option value="">استفاده از الگوی ذخیره‌شده...</option>
                                    {templates.map(t => (
                                        <option key={t.id} value={t.id}>{t.name} ({getChannelLabel(t.channel)})</option>
                                    ))}
                                </select>
                            </div>
                        )}

                        {/* Add notification buttons */}
                        <div className="flex flex-wrap gap-2">
                            <button type="button" onClick={() => addCustomNotification(ServiceNotificationChannel.Sms)}
                                className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-green-50 text-green-700 border border-green-200 rounded-lg hover:bg-green-100 transition-colors">
                                <Smartphone className="w-3.5 h-3.5" /> افزودن پیامک
                            </button>
                            <button type="button" onClick={() => addCustomNotification(ServiceNotificationChannel.InApp)}
                                className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors">
                                <MessageSquare className="w-3.5 h-3.5" /> افزودن اعلان داخل برنامه
                            </button>
                            <button type="button" onClick={() => addCustomNotification(ServiceNotificationChannel.Email)}
                                className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-purple-50 text-purple-700 border border-purple-200 rounded-lg hover:bg-purple-100 transition-colors">
                                <Mail className="w-3.5 h-3.5" /> افزودن ایمیل
                            </button>
                        </div>

                        {/* Custom notifications list */}
                        {customNotifications.map((notif, ni) => (
                            <div key={ni} className="border border-gray-200 rounded-xl p-3 space-y-3 bg-gray-50/50">
                                <div className="flex items-center justify-between">
                                    <span className="flex items-center gap-1.5 text-xs font-bold text-gray-700">
                                        {getChannelIcon(notif.channel)}
                                        {getChannelLabel(notif.channel)}
                                    </span>
                                    <div className="flex items-center gap-1">
                                        {savingTemplateIndex === ni ? (
                                            <>
                                                <input
                                                    type="text"
                                                    autoFocus
                                                    placeholder="نام الگو"
                                                    value={templateName}
                                                    onChange={(e) => setTemplateName(e.target.value)}
                                                    onKeyDown={(e) => { if (e.key === 'Enter') { void handleSaveAsTemplate(ni); } }}
                                                    className="px-2 py-1 border border-gray-300 rounded text-xs w-28"
                                                />
                                                <button type="button" onClick={() => void handleSaveAsTemplate(ni)}
                                                    className="text-green-600 hover:text-green-800" title="ذخیره الگو">
                                                    <Save className="w-4 h-4" />
                                                </button>
                                                <button type="button" onClick={() => { setSavingTemplateIndex(null); setTemplateName(''); }}
                                                    className="text-gray-400 hover:text-gray-600">
                                                    <X className="w-4 h-4" />
                                                </button>
                                            </>
                                        ) : (
                                            <button type="button" onClick={() => { setSavingTemplateIndex(ni); setTemplateName(''); }}
                                                className="text-indigo-500 hover:text-indigo-700" title="ذخیره به‌عنوان الگو">
                                                <Save className="w-4 h-4" />
                                            </button>
                                        )}
                                        <button type="button" onClick={() => removeCustomNotification(ni)}
                                            className="text-red-500 hover:text-red-700">
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                    <input
                                        type="text"
                                        placeholder="عنوان"
                                        value={notif.title ?? ''}
                                        onChange={(e) => updateCustomNotification(ni, { title: e.target.value })}
                                        className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-indigo-500 focus:border-indigo-500"
                                    />
                                    {notif.channel === ServiceNotificationChannel.Email && (
                                        <input
                                            type="text"
                                            placeholder="موضوع ایمیل"
                                            value={notif.emailSubject ?? ''}
                                            onChange={(e) => updateCustomNotification(ni, { emailSubject: e.target.value })}
                                            className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-indigo-500 focus:border-indigo-500"
                                        />
                                    )}
                                </div>

                                <textarea
                                    placeholder="متن اعلان"
                                    rows={2}
                                    value={notif.message ?? ''}
                                    onChange={(e) => updateCustomNotification(ni, { message: e.target.value })}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-indigo-500 focus:border-indigo-500"
                                />

                                {/* Recipients */}
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-gray-600">گیرندگان ({notif.recipients.length})</span>
                                        <button type="button" onClick={() => addRecipient(ni)}
                                            className="flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-800">
                                            <Plus className="w-3.5 h-3.5" /> افزودن گیرنده
                                        </button>
                                    </div>
                                    {notif.recipients.map((rec, ri) => (
                                        <div key={ri} className="grid grid-cols-2 md:grid-cols-4 gap-2 p-2 bg-white rounded-lg border border-gray-200">
                                            <input
                                                type="text"
                                                placeholder="نام"
                                                value={rec.name}
                                                onChange={(e) => updateRecipient(ni, ri, { name: e.target.value })}
                                                className="px-2 py-1.5 border border-gray-300 rounded text-xs"
                                            />
                                            <input
                                                type="text"
                                                placeholder="سمت"
                                                value={rec.role ?? ''}
                                                onChange={(e) => updateRecipient(ni, ri, { role: e.target.value })}
                                                className="px-2 py-1.5 border border-gray-300 rounded text-xs"
                                            />
                                            {notif.channel === ServiceNotificationChannel.Sms ? (
                                                <input
                                                    type="tel"
                                                    placeholder="شماره موبایل"
                                                    value={rec.phoneNumber ?? ''}
                                                    onChange={(e) => updateRecipient(ni, ri, { phoneNumber: e.target.value })}
                                                    className="px-2 py-1.5 border border-gray-300 rounded text-xs"
                                                    style={{ direction: 'ltr' }}
                                                />
                                            ) : notif.channel === ServiceNotificationChannel.Email ? (
                                                <input
                                                    type="email"
                                                    placeholder="ایمیل"
                                                    value={rec.email ?? ''}
                                                    onChange={(e) => updateRecipient(ni, ri, { email: e.target.value })}
                                                    className="px-2 py-1.5 border border-gray-300 rounded text-xs"
                                                    style={{ direction: 'ltr' }}
                                                />
                                            ) : (
                                                <input
                                                    type="text"
                                                    placeholder="شناسه کاربر"
                                                    value={rec.userId ?? ''}
                                                    onChange={(e) => updateRecipient(ni, ri, { userId: e.target.value })}
                                                    className="px-2 py-1.5 border border-gray-300 rounded text-xs"
                                                    style={{ direction: 'ltr' }}
                                                />
                                            )}
                                            <button type="button" onClick={() => removeRecipient(ni, ri)}
                                                className="text-red-500 hover:text-red-700 flex items-center justify-center">
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}

                        {customNotifications.length === 0 && (
                            <div className="text-center py-4 text-xs text-gray-400 border border-dashed border-gray-200 rounded-lg">
                                برای افزودن اعلان دلخواه، یکی از دکمه‌های بالا را انتخاب کنید.
                            </div>
                        )}
                    </div>
                </div>

                <div className="flex justify-end pt-2">
                    <button 
                        type="submit" 
                        disabled={isSubmitting}
                        className="bg-teal-600 text-white px-6 py-2 rounded-lg hover:bg-teal-700 disabled:opacity-50 transition-colors"
                    >
                        {isSubmitting ? 'در حال ثبت...' : 'ثبت نهایی'}
                    </button>
                </div>
            </form>
        </div>
      )}

      {/* Content Area */}
      {activeSubTab === 'history' ? (
          <div className="space-y-4">
            {services.length === 0 ? (
                <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border border-dashed border-gray-300">
                    هنوز خدمتی ثبت نشده است.
                </div>
            ) : (
                services.map(s => {
                    const displayDate = s.scheduledDate || s.performedAt;
                    const notifs = s.notifications ?? [];
                    return (
                <div 
                    key={s.id} 
                    className={`bg-white border border-gray-200 p-4 rounded-xl transition-shadow flex flex-col md:flex-row md:items-center justify-between gap-4 ${new Date(displayDate) > new Date() ? 'cursor-pointer hover:shadow-md hover:border-teal-300' : ''}`}
                    onClick={() => {
                        if (new Date(displayDate) > new Date()) {
                            handleEdit(s);
                        }
                    }}
                >
                    <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                            <h4 className="font-bold text-gray-900">{s.serviceTitle}</h4>
                            {getStatusBadge(s.status)}
                            {notifs.length > 0 && (
                                <span className="flex items-center gap-1 text-xs text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">
                                    <Bell className="w-3 h-3" />
                                    {notifs.length} اعلان
                                </span>
                            )}
                        </div>
                        <p className="text-sm text-gray-600 line-clamp-2">{s.description}</p>
                        {s.notes && <p className="text-xs text-gray-500 mt-1 italic">یادداشت: {s.notes}</p>}
                        {notifs.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-2">
                                {notifs.slice(0, 4).map(n => (
                                    <span key={n.id} className={`text-[10px] px-1.5 py-0.5 rounded ${
                                        n.status === ServiceNotificationStatus.Sent || n.status === ServiceNotificationStatus.Delivered
                                            ? 'bg-green-50 text-green-700'
                                            : n.status === ServiceNotificationStatus.Failed
                                                ? 'bg-red-50 text-red-700'
                                                : 'bg-gray-100 text-gray-600'
                                    }`}>
                                        {getChannelLabel(n.channel)}: {n.recipientDisplayName || (n.recipientPhoneNumber || n.recipientEmail || '—')}
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>
                    
                    <div className="flex flex-col md:items-end gap-1 text-sm text-gray-500 min-w-[150px] border-t md:border-t-0 md:border-r border-gray-100 md:pr-4 pt-2 md:pt-0">
                        <div className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            <span>{new Date(displayDate).toLocaleDateString('fa-IR')}</span>
                            {s.scheduledStartTime && (
                                <span className="text-xs">ساعت {s.scheduledStartTime}</span>
                            )}
                        </div>
                        <div className="flex items-center gap-1 text-xs">
                            <span>انجام دهنده:</span>
                            <span className="font-medium text-gray-700">{s.performerName}</span>
                        </div>
                    </div>
                </div>
                );})
            )}
          </div>
      ) : (
          <ReminderTimeline />
      )}
    </div>
  );
}
