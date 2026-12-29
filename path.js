/* The one-year path. Ticks are stored by step id: wording, order and dates can change without losing progress.
   `to` is the latest date; the next phase opens as soon as its four steps are ticked.
   `mix` is the suggested 60/30/10 split for that phase, by route id (see ROUTES in app.js). */
const N8N = 'https://community.n8n.io/t/the-n8n-academy-is-here/299695.md', PY = 'https://cs50.harvard.edu/python';
const PATH = {
  start: '2027-01-02',
  phases: [
    { id: 'p1', title: 'کلیات و اولین اتوماسیون', from: '2027-01-02', to: '2027-02-12', mix: { learn: 60, own: 30, watch: 10 },
      proof: 'یه اتوماسیون که هر روز به درد همو استودیو می‌خوره',
      links: [['آکادمی n8n', N8N], ['پایتون هاروارد', PY]],
      steps: [
        { id: 'n8n-1', t: 'دوره‌های QS101 و N8N101 در آکادمی n8n' },
        { id: 'py-1', t: 'تمرین‌های هفته‌ی ۰ تا ۳ پایتون' },
        { id: 'explain', t: 'یه صفحه توضیح با زبان خودم: مدل، پرامپت، API، ایجنت و MCP چین و چطور به هم وصل می‌شن' },
        { id: 'auto-own', t: 'یه اتوماسیون برای همو استودیو که دو هفته بدون خرابی کار کرده' }] },
    { id: 'p2', title: 'اولین کسب‌وکار کوچیک', from: '2027-02-13', to: '2027-04-09', mix: { learn: 60, client: 30, watch: 10 },
      proof: 'یه کسب‌وکار کوچیک دو هفته ازش استفاده کرده',
      links: [['آکادمی n8n', N8N], ['مارکتینگ HubSpot', 'https://academy.hubspot.com/courses/digital-marketing']],
      steps: [
        { id: 'n8n-2', t: 'دوره‌های N8N102 و N8N103، با تمرین API، جیسون و وب‌هوک' },
        { id: 'talk-5', t: 'گفتگو با ۵ صاحب کسب‌وکار درباره‌ی کار تکراری و ضعف تبلیغشون' },
        { id: 'auto-client', t: 'یه اتوماسیون کوچیک برای یکی از اون‌ها، با تأیید آدم قبل از هر ارسال' },
        { id: 'marketing', t: 'مدرک مارکتینگ دیجیتال HubSpot و یه تبلیغ کوچیک برای همو استودیو، با هزینه و نتیجه‌ی ثبت‌شده' }] },
    { id: 'p3', title: 'اولین مشتری پولی', from: '2027-04-10', to: '2027-06-18', mix: { client: 60, learn: 30, watch: 10 },
      proof: 'یه مشتری پول داده، حتی کم',
      links: [['پایتون هاروارد', PY], ['الگوهای ایجنت', 'https://www.anthropic.com/engineering/building-effective-agents']],
      steps: [
        { id: 'py-2', t: 'تمرین‌های هفته‌ی ۴ تا ۶ پایتون' },
        { id: 'offer', t: 'یه بسته‌ی اتوماسیون و مارکتینگ برای یه صنف مشخص، با قیمت نصب و نگهداری ماهانه' },
        { id: 'paid', t: 'اولین مشتری پولی' },
        { id: 'agent-n8n', t: 'یه ایجنت ساده با n8n، با ۲۰ تست و درصد موفقیت ثبت‌شده' }] },
    { id: 'p4', title: 'ایجنت با کد', from: '2027-06-19', to: '2027-09-24', mix: { learn: 60, client: 30, watch: 10 },
      proof: 'یه ایجنت پایتونی با ۳ ابزار و درصد موفقیت ثبت‌شده',
      links: [['ایجنت Hugging Face', 'https://huggingface.co/learn/agents-course/unit0/introduction'], ['آکادمی Anthropic', 'https://anthropic.skilljar.com/']],
      steps: [
        { id: 'hf', t: 'دوره‌ی ایجنت Hugging Face تا گواهی اول' },
        { id: 'agent-py', t: 'یه ایجنت پایتونی با ۳ ابزار، بدون فریم‌ورک، که از همون ۲۰ تست رد شده' },
        { id: 'mcp', t: 'یه سرور MCP و یه Skill که خودم نوشتم' },
        { id: 'guard', t: 'لاگ، سقف هزینه و دسترسی محدود برای ایجنت' }] },
    { id: 'p5', title: 'چند ایجنت، تیم و تدریس', from: '2027-09-25', to: '2027-12-31', mix: { learn: 60, teach: 30, watch: 10 },
      proof: 'سیستم چندایجنتی خودم، یه همکار و یه کارگاه',
      links: [['سیستم چندایجنتی', 'https://www.anthropic.com/engineering/multi-agent-research-system']],
      steps: [
        { id: 'line', t: 'ساخت خط تولید: اسکریپت، بعد صدا و ویدیو هم‌زمان، بعد زمان‌بندی انتشار' },
        { id: 'compare', t: 'ساخت همون کار با یه ایجنت تکی و مقایسه‌ی هزینه، زمان و کیفیت' },
        { id: 'mate', t: 'یه همکار ثابت که پروژه‌ی یه مشتری رو یک ماه جلو برده، با نظارت روزی نیم ساعت' },
        { id: 'workshop', t: 'یه کارگاه کوچیک برای ۵ نفر، با پروژه‌های واقعی خودم' }] }
  ]
};
