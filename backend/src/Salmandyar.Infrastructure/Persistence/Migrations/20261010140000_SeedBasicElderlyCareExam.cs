using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Salmandyar.Infrastructure.Persistence;

#nullable disable

namespace Salmandyar.Infrastructure.Persistence.Migrations
{
    [DbContext(typeof(ApplicationDbContext))]
    [Migration("20261010140000_SeedBasicElderlyCareExam")]
    /// <inheritdoc />
    public partial class SeedBasicElderlyCareExam : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            var sql = @"
DO $$
DECLARE
    form_id int;
    q_id int;
BEGIN
    -- Insert the exam form (Type = 3 = Exam, Workflow = 'Assessment')
    INSERT INTO ""AssessmentForms"" (""Code"", ""Title"", ""Description"", ""Type"", ""TargetTypesJson"", ""Workflow"", ""IsActive"", ""Version"", ""IsDefault"", ""EstimatedDurationMinutes"", ""IntroTitle"", ""IntroDescription"", ""CreatedAt"")
    VALUES ('academy-basic-elderly-care-exam-v1', 'آزمون دوره آموزش پایه مراقب سالمند', 'آزمون پایان دوره آموزش پایه مراقب سالمند (۱۸ فصل)', 3, '[3]', 'Assessment', true, 1, false, 20, 'آزمون پایان دوره', 'لطفاً به تمام ۴۰ سوال پاسخ دهید. حد نصاب قبولی ۷۰٪ است.', NOW())
    RETURNING ""Id"" INTO form_id;

    -- Question 1
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'مهم‌ترین اصل در رابطه مراقب و سالمند چیست؟', 0, 1, '', 0, 'q1', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'سرعت انجام کار', 0, false, 0),
    (q_id, 'احترام، ایمنی و حفظ کرامت سالمند', 1, true, 1),
    (q_id, 'تصمیم‌گیری به جای سالمند', 0, false, 2),
    (q_id, 'انجام همه کارها بدون اطلاع سالمند', 0, false, 3);

    -- Question 2
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'مراقب در مورد داروی سالمند چه کاری نباید انجام دهد؟', 0, 1, '', 1, 'q2', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'طبق برنامه موجود عمل کند', 0, false, 0),
    (q_id, 'مشکل مصرف دارو را گزارش کند', 0, false, 1),
    (q_id, 'خودسرانه مقدار دارو را تغییر دهد', 1, true, 2),
    (q_id, 'زمان مصرف را طبق برنامه یادآوری کند', 0, false, 3);

    -- Question 3
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'کدام مورد خطر سقوط را افزایش می‌دهد؟', 0, 1, '', 2, 'q3', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'مسیر روشن', 0, false, 0),
    (q_id, 'کف خشک', 0, false, 1),
    (q_id, 'سیم رهاشده در مسیر', 1, true, 2),
    (q_id, 'مسیر مرتب', 0, false, 3);

    -- Question 4
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'در ارتباط با سالمندی که مشکل شنوایی دارد، کدام روش مناسب‌تر است؟', 0, 1, '', 3, 'q4', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'داد زدن', 0, false, 0),
    (q_id, 'صحبت کردن در حالی که پشت به او هستیم', 0, false, 1),
    (q_id, 'صحبت آرام و واضح از روبه‌رو', 1, true, 2),
    (q_id, 'نادیده گرفتن مشکل', 0, false, 3);

    -- Question 5
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'اطلاعات پزشکی سالمند باید چگونه مدیریت شود؟', 0, 1, '', 4, 'q5', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'در اختیار همه آشنایان قرار گیرد', 0, false, 0),
    (q_id, 'فقط در محدوده مجاز و موردنیاز استفاده شود', 1, true, 1),
    (q_id, 'در شبکه اجتماعی منتشر شود', 0, false, 2),
    (q_id, 'برای دوستان تعریف شود', 0, false, 3);

    -- Question 6
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'اگر سالمند ناگهان دچار تغییر قابل توجه در هوشیاری شود، مراقب باید چه کند؟', 0, 1, '', 5, 'q6', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'خودش بیماری را تشخیص دهد', 0, false, 0),
    (q_id, 'موضوع را نادیده بگیرد', 0, false, 1),
    (q_id, 'ایمنی را حفظ و طبق برنامه اضطراری و مسیر اطلاع‌رسانی اقدام کند', 1, true, 2),
    (q_id, 'داروی جدید بدهد', 0, false, 3);

    -- Question 7
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'کدام مورد نمونه ثبت گزارش مناسب است؟', 0, 1, '', 6, 'q7', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, '«امروز خیلی بد بود.»', 0, false, 0),
    (q_id, '«به نظرم حالش خراب است.»', 0, false, 1),
    (q_id, '«ساعت ۱۵:۳۰ اعلام کرد احساس ضعف دارد و فعالیتش نسبت به صبح کمتر بود.»', 1, true, 2),
    (q_id, '«اصلاً خوب نبود.»', 0, false, 3);

    -- Question 8
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'در هنگام کمک به بهداشت شخصی سالمند چه چیزی اهمیت ویژه دارد؟', 0, 1, '', 7, 'q8', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'عجله', 0, false, 0),
    (q_id, 'حفظ حریم خصوصی و ایمنی', 1, true, 1),
    (q_id, 'انجام کار بدون توضیح', 0, false, 2),
    (q_id, 'صحبت درباره وضعیت سالمند با دیگران', 0, false, 3);

    -- Question 9
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'اگر مسیر رفت‌وآمد سالمند با وسیله‌ای مسدود شده باشد، چه باید کرد؟', 0, 1, '', 8, 'q9', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'نادیده گرفت', 0, false, 0),
    (q_id, 'خطر را برطرف یا گزارش کرد', 1, true, 1),
    (q_id, 'سالمند را مجبور به عبور کرد', 0, false, 2),
    (q_id, 'چراغ‌ها را خاموش کرد', 0, false, 3);

    -- Question 10
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'کدام مورد نمونه سوءاستفاده مالی است؟', 0, 1, '', 9, 'q10', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'ثبت هزینه طبق روال مجاز', 0, false, 0),
    (q_id, 'استفاده شخصی از پول سالمند بدون اجازه', 1, true, 1),
    (q_id, 'تحویل رسید هزینه', 0, false, 2),
    (q_id, 'گزارش هزینه به فرد مسئول', 0, false, 3);

    -- Question 11
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'در برخورد با سالمند دچار دمانس، کدام روش مناسب‌تر است؟', 0, 1, '', 10, 'q11', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'بحث کردن', 0, false, 0),
    (q_id, 'فریاد زدن', 0, false, 1),
    (q_id, 'صحبت آرام و کوتاه', 1, true, 2),
    (q_id, 'تهدید کردن', 0, false, 3);

    -- Question 12
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'اگر مراقب روش صحیح جابه‌جایی سالمند را نداند، چه کند؟', 0, 1, '', 11, 'q12', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'با حدس خود عمل کند', 0, false, 0),
    (q_id, 'سالمند را به زور بلند کند', 0, false, 1),
    (q_id, 'کمک فرد آموزش‌دیده را درخواست کند', 1, true, 2),
    (q_id, 'سالمند را رها کند', 0, false, 3);

    -- Question 13
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'مراقب در مورد تشخیص بیماری چه نقشی دارد؟', 0, 1, '', 12, 'q13', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'تشخیص قطعی', 0, false, 0),
    (q_id, 'تجویز درمان', 0, false, 1),
    (q_id, 'مشاهده و گزارش تغییرات، در محدوده وظایف', 1, true, 2),
    (q_id, 'تغییر دارو', 0, false, 3);

    -- Question 14
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'کدام مورد در پایان شیفت باید منتقل شود؟', 0, 1, '', 13, 'q14', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'فقط مسائل شخصی مراقب', 0, false, 0),
    (q_id, 'تغییرات مهم و حوادث مربوط به سالمند', 1, true, 1),
    (q_id, 'شایعات', 0, false, 2),
    (q_id, 'اطلاعات غیرمرتبط', 0, false, 3);

    -- Question 15
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'اگر سالمند هنگام خوردن غذا دچار مشکل غیرمعمول بلع شود، مراقب چه کند؟', 0, 1, '', 14, 'q15', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'رژیم غذایی را خودش تغییر دهد', 0, false, 0),
    (q_id, 'موضوع را نادیده بگیرد', 0, false, 1),
    (q_id, 'طبق برنامه موجود عمل و مشکل را گزارش کند', 1, true, 2),
    (q_id, 'غذای بیشتری بدهد', 0, false, 3);

    -- Question 16
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'کدام رفتار حرفه‌ای‌تر است؟', 0, 1, '', 15, 'q16', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'قرض گرفتن پول از سالمند', 0, false, 0),
    (q_id, 'استفاده شخصی از وسایل سالمند', 0, false, 1),
    (q_id, 'رعایت مرزهای حرفه‌ای', 1, true, 2),
    (q_id, 'گرفتن هدیه با هدف ایجاد تعهد', 0, false, 3);

    -- Question 17
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'چرا ثبت گزارش مراقبتی مهم است؟', 0, 1, '', 16, 'q17', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'برای پر کردن وقت', 0, false, 0),
    (q_id, 'برای ایجاد تداوم و انتقال دقیق اطلاعات', 1, true, 1),
    (q_id, 'برای انتشار عمومی', 0, false, 2),
    (q_id, 'برای حذف مسئولیت مراقب', 0, false, 3);

    -- Question 18
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'در شرایط اضطراری اولویت چیست؟', 0, 1, '', 17, 'q18', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'گرفتن عکس', 0, false, 0),
    (q_id, 'حفظ ایمنی و اجرای برنامه اضطراری', 1, true, 1),
    (q_id, 'تکمیل گزارش قبل از هر اقدامی', 0, false, 2),
    (q_id, 'تماس با دوستان', 0, false, 3);

    -- Question 19
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'کدام گزینه نشان‌دهنده حفظ کرامت سالمند است؟', 0, 1, '', 18, 'q19', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'تصمیم‌گیری بدون اطلاع او', 0, false, 0),
    (q_id, 'توضیح دادن قبل از کمک', 1, true, 1),
    (q_id, 'صحبت درباره او جلوی دیگران', 0, false, 2),
    (q_id, 'استفاده از لحن تحقیرآمیز', 0, false, 3);

    -- Question 20
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'مراقب در صورت خستگی شدید و ناتوانی در انجام ایمن وظیفه چه کند؟', 0, 1, '', 19, 'q20', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'موضوع را پنهان کند', 0, false, 0),
    (q_id, 'وظیفه را به شکل ناایمن ادامه دهد', 0, false, 1),
    (q_id, 'به فرد مسئول اطلاع دهد', 1, true, 2),
    (q_id, 'سالمند را بدون اطلاع رها کند', 0, false, 3);

    -- Question 21
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'کدام مورد اطلاعات محرمانه محسوب می‌شود؟', 0, 1, '', 20, 'q21', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'وضعیت پزشکی سالمند', 1, true, 0),
    (q_id, 'اطلاعات عمومی آب‌وهوا', 0, false, 1),
    (q_id, 'برنامه تلویزیونی', 0, false, 2),
    (q_id, 'اخبار عمومی', 0, false, 3);

    -- Question 22
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'اگر داروی سالمند به اشتباه مصرف شده باشد، بهترین اقدام چیست؟', 0, 1, '', 21, 'q22', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'پنهان کردن موضوع', 0, false, 0),
    (q_id, 'حدس زدن داروی بعدی', 0, false, 1),
    (q_id, 'اجرای مسیر اضطراری و اطلاع سریع به فرد یا مرکز مسئول', 1, true, 2),
    (q_id, 'تغییر برنامه دارو توسط خود مراقب', 0, false, 3);

    -- Question 23
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'کدام گزینه برای پیشگیری از سقوط مناسب است؟', 0, 1, '', 22, 'q23', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'روشنایی کافی', 1, true, 0),
    (q_id, 'کف خیس', 0, false, 1),
    (q_id, 'وسایل در مسیر', 0, false, 2),
    (q_id, 'سیم‌های رهاشده', 0, false, 3);

    -- Question 24
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'هنگام صحبت با سالمند، مراقب باید:', 0, 1, '', 23, 'q24', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'دائماً حرف او را قطع کند', 0, false, 0),
    (q_id, 'به او فرصت پاسخ بدهد', 1, true, 1),
    (q_id, 'با صدای بلند فریاد بزند', 0, false, 2),
    (q_id, 'به جای او پاسخ دهد', 0, false, 3);

    -- Question 25
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'اگر سالمند رفتار غیرعادی و ناگهانی نشان دهد، مراقب باید:', 0, 1, '', 24, 'q25', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'آن را همیشه به دمانس نسبت دهد', 0, false, 0),
    (q_id, 'تغییر را جدی بگیرد و گزارش کند', 1, true, 1),
    (q_id, 'داروی جدید بدهد', 0, false, 2),
    (q_id, 'آن را مخفی کند', 0, false, 3);

    -- Question 26
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'کدام گزینه نمونه گزارش عینی است؟', 0, 1, '', 25, 'q26', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, '«فکر می‌کنم تنبل شده.»', 0, false, 0),
    (q_id, '«به نظرم خیلی عجیب رفتار کرد.»', 0, false, 1),
    (q_id, '«ساعت ۱۰:۲۰ اعلام کرد سرگیجه دارد و برای نشستن کمک خواست.»', 1, true, 2),
    (q_id, '«امروز اصلاً خوب نبود.»', 0, false, 3);

    -- Question 27
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'اگر کاری خارج از آموزش و شرح وظایف مراقب باشد، چه باید کرد؟', 0, 1, '', 26, 'q27', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'انجام آن بدون اطلاع', 0, false, 0),
    (q_id, 'بررسی صلاحیت و درخواست راهنمایی از فرد مسئول', 1, true, 1),
    (q_id, 'حدس زدن روش انجام', 0, false, 2),
    (q_id, 'آموزش دادن به خود در همان لحظه', 0, false, 3);

    -- Question 28
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'در مورد پول سالمند، کدام رفتار صحیح است؟', 0, 1, '', 27, 'q28', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'استفاده شخصی', 0, false, 0),
    (q_id, 'قرض گرفتن', 0, false, 1),
    (q_id, 'رعایت دقیق روال مجاز و ثبت هزینه‌ها', 1, true, 2),
    (q_id, 'نگهداری بدون ثبت', 0, false, 3);

    -- Question 29
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'کدام رفتار در برابر سالمند مضطرب مناسب‌تر است؟', 0, 1, '', 28, 'q29', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'بحث و مشاجره', 0, false, 0),
    (q_id, 'تهدید', 0, false, 1),
    (q_id, 'لحن آرام و بررسی علت ناراحتی', 1, true, 2),
    (q_id, 'تمسخر', 0, false, 3);

    -- Question 30
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'عکس گرفتن از سالمند و انتشار آن در شبکه اجتماعی:', 0, 1, '', 29, 'q30', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'همیشه آزاد است', 0, false, 0),
    (q_id, 'در صورت وجود مجوز مناسب و رعایت حریم خصوصی باید بررسی شود', 1, true, 1),
    (q_id, 'همیشه اجباری است', 0, false, 2),
    (q_id, 'بخشی از وظایف مراقب است', 0, false, 3);

    -- Question 31
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'در شروع شیفت، یکی از اقدامات مناسب چیست؟', 0, 1, '', 30, 'q31', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'نادیده گرفتن گزارش شیفت قبل', 0, false, 0),
    (q_id, 'بررسی وضعیت سالمند و دریافت اطلاعات مهم', 1, true, 1),
    (q_id, 'ترک منزل', 0, false, 2),
    (q_id, 'تغییر برنامه مراقبتی', 0, false, 3);

    -- Question 32
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'کدام مورد می‌تواند نشانه خطر محیطی باشد؟', 0, 1, '', 31, 'q32', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'مسیر مرتب', 0, false, 0),
    (q_id, 'نور کافی', 0, false, 1),
    (q_id, 'کف لغزنده', 1, true, 2),
    (q_id, 'دسترسی مناسب به تلفن', 0, false, 3);

    -- Question 33
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'اگر سالمند تمایل ندارد کاری را انجام دهد، مراقب باید ابتدا:', 0, 1, '', 32, 'q33', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'او را مجبور کند', 0, false, 0),
    (q_id, 'علت را بررسی و انتخاب او را تا حد امکان محترم بشمارد', 1, true, 1),
    (q_id, 'تهدید کند', 0, false, 2),
    (q_id, 'بدون توضیح کار را انجام دهد', 0, false, 3);

    -- Question 34
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'مراقب در برابر اطلاعات خانوادگی سالمند باید:', 0, 1, '', 33, 'q34', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'آنها را برای دیگران تعریف کند', 0, false, 0),
    (q_id, 'محرمانگی را رعایت کند', 1, true, 1),
    (q_id, 'در شبکه اجتماعی منتشر کند', 0, false, 2),
    (q_id, 'برای سرگرمی از آنها استفاده کند', 0, false, 3);

    -- Question 35
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'در صورت بروز حادثه، پس از اقدام فوری برای حفظ ایمنی، چه کاری اهمیت دارد؟', 0, 1, '', 34, 'q35', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'پنهان کردن حادثه', 0, false, 0),
    (q_id, 'ثبت و گزارش دقیق حادثه', 1, true, 1),
    (q_id, 'حذف اطلاعات', 0, false, 2),
    (q_id, 'مقصر دانستن سالمند', 0, false, 3);

    -- Question 36
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'کدام گزینه درباره فعالیت بدنی سالمند صحیح‌تر است؟', 0, 1, '', 35, 'q36', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'همه سالمندان باید دقیقاً یک برنامه داشته باشند', 0, false, 0),
    (q_id, 'فعالیت باید با توانایی و برنامه توصیه‌شده سالمند هماهنگ باشد', 1, true, 1),
    (q_id, 'سالمند نباید هیچ فعالیتی داشته باشد', 0, false, 2),
    (q_id, 'مراقب باید برنامه ورزشی پزشکی تجویز کند', 0, false, 3);

    -- Question 37
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'اگر مراقب متوجه تغییر قابل توجه در اشتهای سالمند شود:', 0, 1, '', 36, 'q37', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'موضوع را نادیده بگیرد', 0, false, 0),
    (q_id, 'مقدار غذا را خودسرانه دو برابر کند', 0, false, 1),
    (q_id, 'طبق برنامه عمل و تغییر را گزارش کند', 1, true, 2),
    (q_id, 'دارو اضافه کند', 0, false, 3);

    -- Question 38
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'کدام مورد مرز حرفه‌ای را نقض می‌کند؟', 0, 1, '', 37, 'q38', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'ثبت گزارش', 0, false, 0),
    (q_id, 'کمک طبق شرح وظایف', 0, false, 1),
    (q_id, 'درخواست پول شخصی از سالمند', 1, true, 2),
    (q_id, 'اطلاع‌رسانی به فرد مسئول', 0, false, 3);

    -- Question 39
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'هدف اصلی تحویل شیفت چیست؟', 0, 1, '', 38, 'q39', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'انتقال اطلاعات مهم برای تداوم مراقبت', 1, true, 0),
    (q_id, 'صحبت درباره مسائل شخصی', 0, false, 1),
    (q_id, 'حذف گزارش‌ها', 0, false, 2),
    (q_id, 'انتقال شایعات', 0, false, 3);

    -- Question 40
    INSERT INTO ""AssessmentQuestions"" (""FormId"", ""Text"", ""Type"", ""Weight"", ""Tags"", ""Order"", ""QuestionKey"", ""IsRequired"")
    VALUES (form_id, 'کدام جمله درباره نقش مراقب صحیح است؟', 0, 1, '', 39, 'q40', true) RETURNING ""Id"" INTO q_id;
    INSERT INTO ""AssessmentOptions"" (""QuestionId"", ""Text"", ""ScoreValue"", ""IsCorrect"", ""Order"") VALUES
    (q_id, 'مراقب جایگزین پزشک است.', 0, false, 0),
    (q_id, 'مراقب می‌تواند هر دارویی را تغییر دهد.', 0, false, 1),
    (q_id, 'مراقب در محدوده آموزش و وظایف تعیین‌شده به سالمند کمک می‌کند.', 1, true, 2),
    (q_id, 'مراقب می‌تواند تشخیص پزشکی بدهد.', 0, false, 3);

    -- Assign the form to the basic elderly care training
    UPDATE ""Trainings"" SET ""AssessmentFormId"" = form_id WHERE ""Title"" LIKE '%آموزش پایه مراقب سالمند%';
END $$;
";
            migrationBuilder.Sql(sql);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            var sql = @"
DO $$
DECLARE
    form_id int;
BEGIN
    SELECT ""Id"" INTO form_id FROM ""AssessmentForms"" WHERE ""Code"" = 'academy-basic-elderly-care-exam-v1' LIMIT 1;
    IF form_id IS NOT NULL THEN
        UPDATE ""Trainings"" SET ""AssessmentFormId"" = NULL WHERE ""AssessmentFormId"" = form_id;
        DELETE FROM ""AssessmentOptions"" WHERE ""QuestionId"" IN (SELECT ""Id"" FROM ""AssessmentQuestions"" WHERE ""FormId"" = form_id);
        DELETE FROM ""AssessmentQuestions"" WHERE ""FormId"" = form_id;
        DELETE FROM ""AssessmentForms"" WHERE ""Id"" = form_id;
    END IF;
END $$;
";
            migrationBuilder.Sql(sql);
        }
    }
}
