/**
 * Legal documents, copied from the Figma frames "Privacy · complete Arabic document" (6:81) and
 * "Terms · complete Arabic document" (6:82). The English text is a translation of the Arabic. The contact address
 * is not stored here: pages use runtimeConfig.public.contactEmail (placeholder until launch, G16).
 */
export type LegalBlock
  = | { type: 'p'; text: string }
    | { type: 'ul'; items: string[] }

export interface LegalSection {
  heading: string
  blocks: LegalBlock[]
}

export interface LegalDoc {
  title: string
  updated: string
  intro: string
  sections: LegalSection[]
}

export type LegalDocs = Record<'ar' | 'en', LegalDoc>

const PRIVACY_AR: LegalDoc = {
  title: 'سياسة الخصوصية',
  updated: '10 ديسمبر 2026',
  intro:
    'توضح هذه السياسة البيانات التي يجمعها تِلو برومبتر (تِلو أو نحن) عند استخدامك الموقع والتطبيق، وكيف نستخدمها ونحميها. كتبناها بلغة بسيطة، وإن كان لديك أي سؤال فراسلنا.',
  sections: [
    {
      heading: 'البيانات التي نجمعها',
      blocks: [
        { type: 'p', text: 'نجمع أقل قدر من البيانات يحتاجه التطبيق ليعمل:' },
        {
          type: 'ul',
          items: [
            'بيانات الحساب: اسمك وبريدك الإلكتروني وكلمة المرور، ونحفظ كلمة المرور مشفرة بطريقة لا تسمح لنا بقراءتها.',
            'نصوصك: عناوين النصوص ومحتواها، لأننا نحفظها في حسابك حتى تصل إليها من أي جهاز.',
            'بيانات الجلسة: عنوان IP ونوع المتصفح ووقت آخر نشاط، لإبقائك مسجل الدخول وحماية حسابك.',
            'قائمة الانتظار: بريدك الإلكتروني إن سجلته لنبلغك عند فتح التسجيل.',
            'خطتك: الخطة التي تستخدمها ومدة اشتراكك، ورقم طلب الترقية إن أرسلته.',
            'التخزين المرتبط: إن ربطت Google Drive نحفظ بريد حساب Google وإذناً محدوداً لإنشاء ملفات تِلو فيه، وبيانات وصفية عن المحاولات التي تنسخها (العنوان والمدة والحجم والتاريخ)، دون محتواها.',
            'تقييمك: إن قيّمت تِلو نحفظ التقييم والرأي الذي تكتبه، ولا نشاركهما مع أحد، ويُحذفان مع حسابك.',
          ],
        },
      ],
    },
    {
      heading: 'ما يبقى على جهازك فقط',
      blocks: [
        {
          type: 'p',
          text: 'التسجيلات الصوتية والمرئية تُحفظ في متصفحك على جهازك ولا تُرفع إلى خوادمنا. وكذلك موضع القراءة وإعدادات اللغة والمظهر ونسخ الاستعادة المؤقتة للنصوص.',
        },
        {
          type: 'p',
          text: 'إن اخترت ربط Google Drive، تُنسخ المحاولات من متصفحك إلى Drive الخاص بك مباشرة، ولا تمر بخوادمنا. لا يرى تِلو في Drive إلا الملفات التي ينشئها، ولا يخزن تِلو التسجيلات أبداً. النسخ متوقف حتى تختار تشغيله، ويمكنك إلغاء الربط في أي وقت من إعدادات التخزين.',
        },
        { type: 'p', text: 'إذا مسحت بيانات الموقع من متصفحك فستُحذف هذه البيانات، لذلك نزل تسجيلاتك المهمة إلى جهازك.' },
      ],
    },
    {
      heading: 'الكاميرا والميكروفون',
      blocks: [
        {
          type: 'p',
          text: 'لا يطلب تِلو الوصول إلى الكاميرا أو الميكروفون إلا عندما تختار إعداد التسجيل. يمكنك التدريب على القراءة دون منح أي إذن، ويمكنك سحب الإذن في أي وقت من إعدادات المتصفح.',
        },
      ],
    },
    {
      heading: 'كيف نستخدم بياناتك',
      blocks: [
        {
          type: 'ul',
          items: [
            'تشغيل حسابك وحفظ نصوصك وعرضها لك.',
            'إرسال رسائل الخدمة الضرورية، مثل تأكيد البريد واستعادة كلمة المرور.',
            'حماية الخدمة من إساءة الاستخدام ومعالجة الأعطال.',
          ],
        },
        { type: 'p', text: 'لا نبيع بياناتك ولا نستخدمها للإعلانات.' },
        { type: 'p', text: 'قد يطّلع الموظفون المخوّلون على نصوصك ونتائج التنسيق لمنع إساءة الاستخدام، ولتحسين النتائج، ولمساعدتك في حل مشكلة. ونسجّل كل اطلاع.' },
        { type: 'p', text: 'عند تنسيق نص برصيدك نحتفظ بنسخة مشفّرة من النص ونتيجته للأغراض نفسها، وتبقى حتى لو حذفت النص، وتُحذف عند حذف حسابك. أما التنسيق بمفتاحك الخاص فلا يُحفظ له هذا السجل.' },
      ],
    },
    {
      heading: 'أين تُحفظ بياناتك ومن يعالجها',
      blocks: [
        { type: 'p', text: 'نعتمد على عدد محدود من مزودي الخدمة لتشغيل تِلو، ولا يحصلون إلا على ما يلزم لأداء دورهم:' },
        {
          type: 'ul',
          items: [
            'Netcup: استضافة الخوادم وقاعدة البيانات في ألمانيا (نورمبرغ).',
            'Cloudflare: إدارة النطاق وحماية الاتصال ونقل البيانات بين متصفحك وخوادمنا.',
            'مزود إرسال البريد الإلكتروني: لإرسال رسائل الخدمة إلى بريدك.',
          ],
        },
      ],
    },
    {
      heading: 'ملفات تعريف الارتباط',
      blocks: [
        {
          type: 'p',
          text: 'نستخدم ملفات تعريف ارتباط ضرورية فقط: ملف لإبقائك مسجل الدخول، وآخر لحماية النماذج من الطلبات المزورة. لا نستخدم ملفات تتبع أو إعلانات.',
        },
      ],
    },
    {
      heading: 'مدة الاحتفاظ',
      blocks: [
        {
          type: 'p',
          text: 'نحتفظ ببيانات حسابك ونصوصك ما دام حسابك قائماً. عند حذف حسابك نحذف بياناته من قاعدة البيانات فوراً، وتُستبدل النسخ الاحتياطية التي قد تحتويها خلال 30 يوماً.',
        },
      ],
    },
    {
      heading: 'حقوقك',
      blocks: [
        { type: 'p', text: 'يحق لك في أي وقت:' },
        {
          type: 'ul',
          items: [
            'الاطلاع على بياناتك وتنزيل نسخة من نصوصك من إعدادات الحساب.',
            'طلب تصحيح بياناتك بمراسلتنا.',
            'حذف حسابك وبياناته.',
            'التواصل معنا لأي استفسار أو طلب يخص بياناتك.',
          ],
        },
      ],
    },
    {
      heading: 'الأطفال',
      blocks: [{ type: 'p', text: 'تِلو غير موجه لمن هم دون 13 عاماً، ولا نجمع بياناتهم عن قصد.' }],
    },
    {
      heading: 'التغييرات على هذه السياسة',
      blocks: [
        { type: 'p', text: 'قد نحدث هذه السياسة عند تغير الخدمة. سنعدل تاريخ آخر تحديث أعلاه، وسنبلغك بالبريد قبل أي تغيير جوهري.' },
      ],
    },
  ],
}

const TERMS_AR: LegalDoc = {
  title: 'شروط الاستخدام',
  updated: '23 نوفمبر 2026',
  intro:
    'باستخدامك تِلو برومبتر (تِلو أو نحن) فأنت توافق على هذه الشروط. اقرأها بعناية، وإن لم توافق عليها فلا تستخدم الخدمة.',
  sections: [
    {
      heading: 'الخدمة',
      blocks: [
        {
          type: 'p',
          text: 'تِلو ملقن نصوص على الويب يساعدك على كتابة نصوصك والتدريب على إلقائها وتسجيلها. للخدمة خطة مجانية وخطة Pro مدفوعة، وتظهر حدود كل خطة وسعرها داخل التطبيق. تُفعَّل Pro بعد تأكيد الدفع، وسنبلغك قبل أي تغيير يؤثر على ما تستخدمه.',
        },
      ],
    },
    {
      heading: 'حسابك',
      blocks: [
        {
          type: 'ul',
          items: [
            'قدم بيانات صحيحة عند إنشاء حسابك وحدثها عند تغيرها.',
            'حافظ على سرية كلمة المرور، فأنت مسؤول عما يجري من خلال حسابك.',
            'أبلغنا فوراً إن اشتبهت بدخول أحد إلى حسابك دون إذنك.',
          ],
        },
      ],
    },
    {
      heading: 'محتواك',
      blocks: [
        {
          type: 'p',
          text: 'نصوصك وتسجيلاتك ملكك. تمنحنا حق حفظ نصوصك ومعالجتها بالقدر اللازم لتشغيل الخدمة لك فقط، وينتهي هذا الحق عند حذفها أو حذف حسابك.',
        },
        { type: 'p', text: 'أنت مسؤول عن محتواك وعن امتلاكك حق استخدامه.' },
      ],
    },
    {
      heading: 'الاستخدام المقبول',
      blocks: [
        { type: 'p', text: 'لا تستخدم تِلو من أجل:' },
        {
          type: 'ul',
          items: [
            'أي نشاط مخالف للأنظمة أو ينتهك حقوق الآخرين.',
            'محاولة الوصول إلى حسابات الآخرين أو أنظمتنا دون إذن.',
            'إثقال الخدمة أو تعطيلها أو استخدامها بطريقة آلية مفرطة.',
          ],
        },
      ],
    },
    {
      heading: 'التسجيلات',
      blocks: [
        {
          type: 'p',
          text: 'تُحفظ التسجيلات في متصفحك على جهازك. نزل ما تريد الاحتفاظ به، فقد تُحذف التسجيلات عند مسح بيانات المتصفح، ولا نستطيع استعادتها.',
        },
        {
          type: 'p',
          text: 'إن ربطت Google Drive، تُنسخ المحاولات التي تختارها إلى Drive الخاص بك، وتبقى ملفاتها في حسابك حتى لو ألغيت الربط أو حذفت حسابك في تِلو. تخضع المساحة في Drive لشروط Google.',
        },
      ],
    },
    {
      heading: 'التوفر وإخلاء المسؤولية',
      blocks: [
        { type: 'p', text: 'نعمل على أن تكون الخدمة متاحة وموثوقة، لكننا نقدمها كما هي دون ضمان بأن تعمل دون انقطاع أو أخطاء.' },
        { type: 'p', text: 'في حدود ما يسمح به النظام، لا نتحمل مسؤولية أي خسارة غير مباشرة تنتج عن استخدام الخدمة أو تعذر استخدامها.' },
      ],
    },
    {
      heading: 'إيقاف الحساب',
      blocks: [
        {
          type: 'p',
          text: 'يمكنك حذف حسابك في أي وقت من الإعدادات. ويحق لنا إيقاف أي حساب يخالف هذه الشروط، وسنبلغك بالسبب ما لم يمنعنا مانع نظامي.',
        },
      ],
    },
    {
      heading: 'النظام المطبق',
      blocks: [{ type: 'p', text: 'تخضع هذه الشروط لأنظمة المملكة العربية السعودية.' }],
    },
    {
      heading: 'التغييرات على الشروط',
      blocks: [
        {
          type: 'p',
          text: 'قد نحدث هذه الشروط من وقت لآخر. سنعدل تاريخ آخر تحديث أعلاه، وسنبلغك بالبريد قبل أي تغيير جوهري. استمرارك في استخدام الخدمة بعد التحديث يعني موافقتك عليه.',
        },
      ],
    },
  ],
}

const p = (text: string): LegalBlock => ({ type: 'p', text })
const ul = (...items: string[]): LegalBlock => ({ type: 'ul', items })
const s = (heading: string, ...blocks: LegalBlock[]): LegalSection => ({ heading, blocks })

const PRIVACY_EN: LegalDoc = {
  title: 'Privacy policy',
  updated: '10 December 2026',
  intro:
    'This policy explains what data Tilw Prompter (Tilw or we) collects when you use the site and the app, and how we use and protect it. We wrote it in plain language; if you have any question, contact us.',
  sections: [
    s('Data we collect',
      p('We collect the least data the app needs to work:'),
      ul(
        'Account data: your name, email address and password. We store the password encrypted in a way that does not let us read it.',
        'Your scripts: their titles and content, because we save them in your account so you can reach them from any device.',
        'Session data: IP address, browser type and time of last activity, to keep you signed in and protect your account.',
        'Waitlist: your email address, if you added it so we can tell you when sign-up opens.',
        'Your plan: the plan you use, how long your subscription lasts, and the upgrade request number if you sent one.',
        'Linked storage: if you link Google Drive, we keep the Google account email, a limited permission to create Tilw files there, and metadata about the takes you copy (title, length, size and date), without their content.',
        'Your rating: if you rate Tilw, we keep the rating and any review you write. We don’t share them with anyone, and they are deleted with your account.',
      )),
    s('What stays on your device only',
      p('Audio and video recordings are kept in your browser on your device and are not uploaded to our servers. The same applies to your reading position, language and appearance settings, and temporary recovery copies of scripts.'),
      p('If you choose to link Google Drive, takes are copied from your browser straight to your own Drive and do not pass through our servers. Tilw sees only the files it creates in Drive, and Tilw never stores recordings. Copying is off until you turn it on, and you can unlink at any time from the storage settings.'),
      p('If you clear the site data from your browser, this data is deleted, so download the recordings that matter to your device.')),
    s('Camera and microphone',
      p('Tilw asks for the camera or microphone only when you choose to set up recording. You can rehearse reading without granting any permission, and you can withdraw permission at any time from your browser settings.')),
    s('How we use your data',
      ul(
        'Running your account, and saving and showing your scripts to you.',
        'Sending necessary service messages, such as email confirmation and password reset.',
        'Protecting the service from abuse and fixing faults.',
      ),
      p('We do not sell your data and we do not use it for advertising.'),
      p('Authorised staff may review your scripts and formatting results to prevent abuse, to improve the results, and to help you with a problem. Every such view is recorded.'),
      p('When you format a script with your credits, we keep an encrypted copy of the text and its result for the same purposes. It stays even if you delete the script, and is deleted when you delete your account. Formatting with your own key keeps no such record.')),
    s('Where your data is kept and who processes it',
      p('We rely on a small number of service providers to run Tilw, and they receive only what they need for their role:'),
      ul(
        'Netcup: server and database hosting in Germany (Nuremberg).',
        'Cloudflare: domain management, connection protection and carrying data between your browser and our servers.',
        'Email delivery provider: to send service messages to your inbox.',
      )),
    s('Cookies',
      p('We use only necessary cookies: one to keep you signed in, and another to protect forms from forged requests. We use no tracking or advertising cookies.')),
    s('Retention',
      p('We keep your account data and scripts for as long as your account exists. When you delete your account we delete its data from the database immediately, and backups that may contain it are replaced within 30 days.')),
    s('Your rights',
      p('At any time you may:'),
      ul(
        'View your data and download a copy of your scripts from the account settings.',
        'Ask us to correct your data by writing to us.',
        'Delete your account and its data.',
        'Contact us with any question or request about your data.',
      )),
    s('Children', p('Tilw is not directed at children under 13, and we do not knowingly collect their data.')),
    s('Changes to this policy',
      p('We may update this policy when the service changes. We will update the date above and tell you by email before any material change.')),
  ],
}

const TERMS_EN: LegalDoc = {
  title: 'Terms of use',
  updated: '23 November 2026',
  intro:
    'By using Tilw Prompter (Tilw or we) you agree to these terms. Read them carefully, and if you do not agree, do not use the service.',
  sections: [
    s('The service',
      p('Tilw is a web teleprompter that helps you write your scripts, rehearse delivering them and record them. The service has a free plan and a paid Pro plan, and each plan’s limits and price are shown inside the app. Pro is activated after payment is confirmed, and we will tell you before any change that affects what you use.')),
    s('Your account',
      ul(
        'Provide accurate information when you create your account and update it when it changes.',
        'Keep your password secret; you are responsible for what happens through your account.',
        'Tell us immediately if you suspect someone has accessed your account without your permission.',
      )),
    s('Your content',
      p('Your scripts and recordings are yours. You grant us the right to store and process your scripts only as far as needed to run the service for you, and this right ends when you delete them or your account.'),
      p('You are responsible for your content and for having the right to use it.')),
    s('Acceptable use',
      p('Do not use Tilw for:'),
      ul(
        'Any activity that breaks the law or violates the rights of others.',
        'Trying to access other people’s accounts or our systems without permission.',
        'Overloading or disrupting the service, or using it in an excessively automated way.',
      )),
    s('Recordings',
      p('Recordings are kept in your browser on your device. Download what you want to keep, because recordings may be deleted when browser data is cleared, and we cannot recover them.'),
      p('If you link Google Drive, the takes you choose are copied to your own Drive, and their files stay in your account even if you unlink or delete your Tilw account. Drive space is subject to Google’s terms.')),
    s('Availability and disclaimer',
      p('We work to keep the service available and reliable, but we provide it as is, with no guarantee that it will run without interruption or errors.'),
      p('To the extent the law allows, we are not liable for any indirect loss resulting from using or being unable to use the service.')),
    s('Account suspension',
      p('You can delete your account at any time from the settings. We may suspend any account that breaks these terms, and we will tell you why unless the law prevents us.')),
    s('Governing law', p('These terms are governed by the laws of the Kingdom of Saudi Arabia.')),
    s('Changes to the terms',
      p('We may update these terms from time to time. We will update the date above and tell you by email before any material change. Continuing to use the service after an update means you accept it.')),
  ],
}

export const PRIVACY: LegalDocs = { ar: PRIVACY_AR, en: PRIVACY_EN }
export const TERMS: LegalDocs = { ar: TERMS_AR, en: TERMS_EN }
