import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

interface SeedQuestion {
  q: string;
  options: [string, string, string, string];
  ans: 'A' | 'B' | 'C' | 'D';
  exp: string;
  section?: string;
}

interface SeedExam {
  categorySlug: string;
  slug: string;
  title: string;
  description: string;
  mode: 'MOCK_TEST' | 'DAILY_QUIZ' | 'PREVIOUS_YEAR' | 'STANDARD' | 'PRACTICE';
  durationMinutes: number;
  positiveMarks: number;
  negativeMarks: number;
  sections?: Array<{ title: string; durationMinutes?: number }>;
  questions: SeedQuestion[];
}

const EXAMS: SeedExam[] = [
  {
    categorySlug: 'mpsc-exams',
    slug: 'mpsc-rajyaseva-prelims-mock-01',
    title: 'MPSC Rajyaseva Prelims Mock Test',
    description: 'Practice MCQs covering Maharashtra History, Geography, and Indian Polity.',
    mode: 'MOCK_TEST',
    durationMinutes: 20,
    positiveMarks: 2,
    negativeMarks: 0.5,
    sections: [
      { title: 'History & Polity' },
      { title: 'Geography & Economy' },
    ],
    questions: [
      {
        section: 'History & Polity',
        q: 'In which year was Chhatrapati Shivaji Maharaj crowned at Raigad Fort?',
        options: ['1670', '1674', '1680', '1664'],
        ans: 'B',
        exp: 'Shivaji Maharaj was crowned Chhatrapati at Raigad on June 6, 1674.',
      },
      {
        section: 'History & Polity',
        q: 'Who founded the Satyashodhak Samaj in Pune in 1873?',
        options: ['Dr. B. R. Ambedkar', 'Mahatma Jyotirao Phule', 'Gopal Ganesh Agarkar', 'Bal Gangadhar Tilak'],
        ans: 'B',
        exp: 'Mahatma Jyotirao Phule established the Satyashodhak Samaj on 24 September 1873.',
      },
      {
        section: 'History & Polity',
        q: 'Which Article of the Indian Constitution deals with the abolition of untouchability?',
        options: ['Article 15', 'Article 16', 'Article 17', 'Article 18'],
        ans: 'C',
        exp: 'Article 17 abolishes untouchability and forbids its practice in any form.',
      },
      {
        section: 'History & Polity',
        q: 'Who was the first Chief Minister of Maharashtra state (formed on 1 May 1960)?',
        options: ['Vasantrao Naik', 'Yashwantrao Chavan', 'Marotrao Kannamwar', 'Vasantdada Patil'],
        ans: 'B',
        exp: 'Yashwantrao Chavan became the first Chief Minister of Maharashtra in 1960.',
      },
      {
        section: 'History & Polity',
        q: 'Which Constitutional Amendment lowered the voting age from 21 to 18 years?',
        options: ['42nd Amendment', '44th Amendment', '61st Amendment', '73rd Amendment'],
        ans: 'C',
        exp: 'The 61st Constitutional Amendment Act, 1988 reduced the voting age to 18.',
      },
      {
        section: 'History & Polity',
        q: 'The "Ashtapradhan" council of ministers was associated with which ruler?',
        options: ['Akbar', 'Chhatrapati Shivaji Maharaj', 'Krishnadevaraya', 'Ranjit Singh'],
        ans: 'B',
        exp: 'Ashtapradhan was the eight-minister advisory council of Shivaji Maharaj.',
      },
      {
        section: 'Geography & Economy',
        q: 'Which is the highest peak in Maharashtra?',
        options: ['Salher', 'Mahabaleshwar', 'Kalsubai', 'Harishchandragad'],
        ans: 'C',
        exp: 'Kalsubai Peak (1,646 m) in the Sahyadri range is the highest peak in Maharashtra.',
      },
      {
        section: 'Geography & Economy',
        q: 'The Girna Dam is built on the Girna River in which district of Maharashtra?',
        options: ['Jalgaon', 'Dhule', 'Nashik', 'Ahmednagar'],
        ans: 'C',
        exp: 'Girna Dam is located near Nandgaon in Nashik district, Maharashtra.',
      },
      {
        section: 'Geography & Economy',
        q: 'Which soil type is most suitable for cotton cultivation in the Deccan Plateau?',
        options: ['Alluvial soil', 'Black (Regur) soil', 'Laterite soil', 'Red soil'],
        ans: 'B',
        exp: 'Black cotton soil (Regur) retains moisture well and is ideal for cotton.',
      },
      {
        section: 'Geography & Economy',
        q: 'Where is the headquarters of the Reserve Bank of India (RBI) located?',
        options: ['New Delhi', 'Mumbai', 'Kolkata', 'Chennai'],
        ans: 'B',
        exp: 'RBI headquarters shifted from Kolkata to Mumbai in 1937.',
      },
      {
        section: 'Geography & Economy',
        q: 'Which river is known as the "Dakshin Ganga" (Ganga of the South)?',
        options: ['Krishna', 'Kaveri', 'Godavari', 'Tungabhadra'],
        ans: 'C',
        exp: 'Godavari is the largest peninsular river and is called Dakshin Ganga.',
      },
      {
        section: 'Geography & Economy',
        q: 'Which district in Maharashtra is famous for Lonar Crater Lake?',
        options: ['Buldhana', 'Akola', 'Amravati', 'Wardha'],
        ans: 'A',
        exp: 'Lonar Lake, a meteorite impact crater lake, is in Buldhana district.',
      },
    ],
  },
  {
    categorySlug: 'ssc-exams',
    slug: 'ssc-cgl-tier1-mock-01',
    title: 'SSC CGL Tier-1 Practice Test',
    description: 'Mixed mock covering Quantitative Aptitude, Reasoning, English, and GK.',
    mode: 'MOCK_TEST',
    durationMinutes: 15,
    positiveMarks: 2,
    negativeMarks: 0.5,
    questions: [
      {
        q: 'If 20% of a number is 45, what is 40% of the same number?',
        options: ['60', '75', '90', '120'],
        ans: 'C',
        exp: '40% is double of 20%, so 2 × 45 = 90.',
      },
      {
        q: 'The ratio of angles of a triangle is 2 : 3 : 4. What is the largest angle?',
        options: ['60°', '72°', '80°', '90°'],
        ans: 'C',
        exp: 'Sum of parts = 9. Largest angle = (4/9) × 180° = 80°.',
      },
      {
        q: 'Find the next number in the series: 2, 6, 12, 20, 30, ?',
        options: ['40', '42', '44', '46'],
        ans: 'B',
        exp: 'Differences are +4, +6, +8, +10, so next is +12 → 42.',
      },
      {
        q: 'A train 150 m long passes a pole in 15 seconds. What is its speed in km/h?',
        options: ['30 km/h', '36 km/h', '42 km/h', '54 km/h'],
        ans: 'B',
        exp: 'Speed = 150/15 = 10 m/s = 10 × 18/5 = 36 km/h.',
      },
      {
        q: 'Choose the synonym of the word "ABUNDANT":',
        options: ['Scarce', 'Plentiful', 'Brief', 'Fragile'],
        ans: 'B',
        exp: 'Abundant means existing in large quantities, i.e., plentiful.',
      },
      {
        q: 'Choose the antonym of "TRANSPARENT":',
        options: ['Clear', 'Lucid', 'Opaque', 'Visible'],
        ans: 'C',
        exp: 'Opaque means not able to be seen through, opposite of transparent.',
      },
      {
        q: 'Who wrote the book "Discovery of India"?',
        options: ['Mahatma Gandhi', 'Jawaharlal Nehru', 'Rabindranath Tagore', 'Sardar Patel'],
        ans: 'B',
        exp: 'Jawaharlal Nehru wrote "The Discovery of India" during his imprisonment in 1944.',
      },
      {
        q: 'What is the SI unit of Electric Current?',
        options: ['Volt', 'Ohm', 'Ampere', 'Watt'],
        ans: 'C',
        exp: 'The SI unit of electric current is the Ampere (A).',
      },
      {
        q: 'Which planet is known as the "Morning Star"?',
        options: ['Mars', 'Venus', 'Jupiter', 'Mercury'],
        ans: 'B',
        exp: 'Venus is bright and visible before sunrise, earning it the name Morning Star.',
      },
      {
        q: 'If A + B = 10 and A − B = 4, what is the value of A × B?',
        options: ['18', '21', '24', '28'],
        ans: 'B',
        exp: 'A = 7, B = 3, so A × B = 21.',
      },
      {
        q: 'Which vitamin is produced in human skin on exposure to sunlight?',
        options: ['Vitamin A', 'Vitamin B12', 'Vitamin C', 'Vitamin D'],
        ans: 'D',
        exp: 'Sunlight triggers synthesis of Vitamin D in the skin.',
      },
      {
        q: 'What is the chemical symbol of Gold?',
        options: ['Ag', 'Gd', 'Au', 'Fe'],
        ans: 'C',
        exp: 'Au comes from the Latin word "aurum" meaning gold.',
      },
    ],
  },
  {
    categorySlug: 'railway-exams',
    slug: 'rrb-ntpc-cbt1-practice-01',
    title: 'RRB NTPC CBT-1 Practice Test',
    description: 'Essential General Science, Mathematics, and Static GK for Railway exams.',
    mode: 'MOCK_TEST',
    durationMinutes: 15,
    positiveMarks: 1,
    negativeMarks: 0.33,
    questions: [
      {
        q: 'Where is the headquarters of Central Railway located?',
        options: ['Pune', 'Nagpur', 'Mumbai CSMT', 'Secunderabad'],
        ans: 'C',
        exp: 'Central Railway headquarters is at Chhatrapati Shivaji Maharaj Terminus, Mumbai.',
      },
      {
        q: 'Which gas is used to fill electric bulbs to prevent filament oxidation?',
        options: ['Oxygen', 'Argon', 'Hydrogen', 'Carbon Dioxide'],
        ans: 'B',
        exp: 'Inert gases like Argon (or Nitrogen) prevent the tungsten filament from oxidizing.',
      },
      {
        q: 'What is the approximate speed of light in a vacuum?',
        options: ['3 × 10^6 m/s', '3 × 10^8 m/s', '3 × 10^10 m/s', '1.5 × 10^8 m/s'],
        ans: 'B',
        exp: 'Speed of light in vacuum is approximately 3 × 10^8 meters per second.',
      },
      {
        q: 'Which is the longest railway platform in India?',
        options: ['Gorakhpur', 'Hubballi (Siddharoodha Swamiji)', 'Kharagpur', 'Kollam'],
        ans: 'B',
        exp: 'Sri Siddharoodha Swamiji Hubballi Junction has the longest railway platform in India.',
      },
      {
        q: 'Which organ in the human body purifies blood by filtering waste?',
        options: ['Heart', 'Liver', 'Kidney', 'Lungs'],
        ans: 'C',
        exp: 'Kidneys filter waste products and excess water from the blood to form urine.',
      },
      {
        q: 'Find the Simple Interest on ₹5,000 at 8% per annum for 2 years.',
        options: ['₹600', '₹700', '₹800', '₹900'],
        ans: 'C',
        exp: 'SI = (P × R × T) / 100 = (5000 × 8 × 2) / 100 = ₹800.',
      },
      {
        q: 'What is the chemical formula of common table salt?',
        options: ['NaOH', 'NaCl', 'KCl', 'Na2CO3'],
        ans: 'B',
        exp: 'Common salt is Sodium Chloride (NaCl).',
      },
      {
        q: 'Which metal is liquid at room temperature?',
        options: ['Sodium', 'Mercury', 'Aluminium', 'Zinc'],
        ans: 'B',
        exp: 'Mercury (Hg) is the only metal that is liquid at standard room temperature.',
      },
      {
        q: 'The first passenger train in India ran between which two stations in 1853?',
        options: ['Delhi and Agra', 'Bombay and Thane', 'Howrah and Hooghly', 'Madras and Arcot'],
        ans: 'B',
        exp: 'India’s first passenger train ran from Bori Bunder (Bombay) to Thane on 16 April 1853.',
      },
      {
        q: 'Which instrument is used to measure atmospheric pressure?',
        options: ['Thermometer', 'Barometer', 'Hygrometer', 'Anemometer'],
        ans: 'B',
        exp: 'A barometer measures atmospheric pressure.',
      },
      {
        q: 'What is the pH value of pure neutral water?',
        options: ['5', '6', '7', '8'],
        ans: 'C',
        exp: 'Pure water is neutral and has a pH of 7.',
      },
      {
        q: 'If 12 workers finish a task in 10 days, how many days will 15 workers take?',
        options: ['6 days', '8 days', '9 days', '12 days'],
        ans: 'B',
        exp: 'Work = 12 × 10 = 120 worker-days. For 15 workers: 120 / 15 = 8 days.',
      },
    ],
  },
  {
    categorySlug: 'banking-exams',
    slug: 'ibps-sbi-po-prelims-mock-01',
    title: 'IBPS & SBI PO Prelims Mock Test',
    description: 'Banking awareness, Quantitative Aptitude, and Reasoning essentials.',
    mode: 'MOCK_TEST',
    durationMinutes: 15,
    positiveMarks: 1,
    negativeMarks: 0.25,
    questions: [
      {
        q: 'What does "CRR" stand for in banking terminology?',
        options: ['Credit Reserve Ratio', 'Cash Reserve Ratio', 'Currency Return Rate', 'Central Repo Rate'],
        ans: 'B',
        exp: 'Cash Reserve Ratio is the percentage of deposits banks must hold with the RBI.',
      },
      {
        q: 'What does "NEFT" stand for?',
        options: [
          'National Electronic Funds Transfer',
          'New Electronic Finance Transaction',
          'National Exchange Fund Transfer',
          'Net Electronic Fund Trade',
        ],
        ans: 'A',
        exp: 'NEFT stands for National Electronic Funds Transfer.',
      },
      {
        q: 'Which bank is the largest public sector bank in India?',
        options: ['Punjab National Bank', 'Bank of Baroda', 'State Bank of India', 'Canara Bank'],
        ans: 'C',
        exp: 'State Bank of India (SBI) is the largest public sector bank in India.',
      },
      {
        q: 'The rate at which the RBI lends short-term funds to commercial banks is called:',
        options: ['Reverse Repo Rate', 'Repo Rate', 'SLR', 'Base Rate'],
        ans: 'B',
        exp: 'Repo Rate is the rate at which the central bank lends money to commercial banks.',
      },
      {
        q: 'What is the full form of "KYC" in banking?',
        options: ['Keep Your Cash', 'Know Your Customer', 'Key Yield Control', 'Know Your Credit'],
        ans: 'B',
        exp: 'KYC stands for Know Your Customer, used for identity verification.',
      },
      {
        q: 'How many digits are there in an IFSC code?',
        options: ['9', '10', '11', '12'],
        ans: 'C',
        exp: 'An Indian Financial System Code (IFSC) is an 11-character alphanumeric code.',
      },
      {
        q: 'Which organization regulates the stock market in India?',
        options: ['RBI', 'SEBI', 'IRDAI', 'NABARD'],
        ans: 'B',
        exp: 'SEBI (Securities and Exchange Board of India) regulates capital markets.',
      },
      {
        q: 'What is the full form of "UPI"?',
        options: ['Unified Payments Interface', 'Universal Payment Integration', 'United Pay Index', 'Unified Public Interface'],
        ans: 'A',
        exp: 'UPI stands for Unified Payments Interface, developed by NPCI.',
      },
      {
        q: 'Find the compound interest on ₹1,000 at 10% p.a. compounded annually for 2 years.',
        options: ['₹200', '₹210', '₹220', '₹250'],
        ans: 'B',
        exp: 'Amount = 1000 × (1.1)^2 = ₹1,210. CI = ₹1,210 − ₹1,000 = ₹210.',
      },
      {
        q: 'If a shopkeeper buys an item for ₹400 and sells it for ₹500, what is the profit %?',
        options: ['20%', '22.5%', '25%', '30%'],
        ans: 'C',
        exp: 'Profit = ₹100. Profit % = (100 / 400) × 100 = 25%.',
      },
      {
        q: 'Where is the headquarters of NABARD located?',
        options: ['New Delhi', 'Pune', 'Mumbai', 'Hyderabad'],
        ans: 'C',
        exp: 'NABARD (National Bank for Agriculture and Rural Development) is headquartered in Mumbai.',
      },
      {
        q: 'Which day is observed as the National Consumer Rights Day in India?',
        options: ['15 March', '24 December', '10 December', '2 October'],
        ans: 'B',
        exp: 'National Consumer Rights Day is observed every year on 24 December.',
      },
    ],
  },
  {
    categorySlug: 'police-bharti',
    slug: 'maharashtra-police-constable-mock-01',
    title: 'Maharashtra Police Bharti Mock Test',
    description: 'Maharashtra GK, Basic Maths, Marathi Grammar & General Knowledge.',
    mode: 'MOCK_TEST',
    durationMinutes: 15,
    positiveMarks: 1,
    negativeMarks: 0,
    questions: [
      {
        q: 'What is the state animal of Maharashtra?',
        options: ['Bengal Tiger', 'Indian Giant Squirrel (Shekru)', 'Sambar Deer', 'Gaur'],
        ans: 'B',
        exp: 'The Indian Giant Squirrel (Shekru) is the state animal of Maharashtra.',
      },
      {
        q: 'What is the state tree of Maharashtra?',
        options: ['Banyan', 'Peepal', 'Mango (Amba)', 'Neem'],
        ans: 'C',
        exp: 'Mango tree (Mangifera indica) is the state tree of Maharashtra.',
      },
      {
        q: 'Which is the largest district in Maharashtra by area?',
        options: ['Pune', 'Ahmednagar', 'Nashik', 'Nagpur'],
        ans: 'B',
        exp: 'Ahmednagar (Ahilyanagar) is the largest district in Maharashtra by area.',
      },
      {
        q: 'Where is the Maharashtra Police Academy located?',
        options: ['Pune', 'Mumbai', 'Nashik', 'Nagpur'],
        ans: 'C',
        exp: 'The Maharashtra Police Academy (MPA) is located in Nashik.',
      },
      {
        q: 'What is the emergency police helpline number across India?',
        options: ['100 / 112', '108', '109', '181'],
        ans: 'A',
        exp: '112 is the integrated national emergency number (along with legacy 100 for police).',
      },
      {
        q: 'How many districts are there in Maharashtra?',
        options: ['34', '35', '36', '38'],
        ans: 'C',
        exp: 'Maharashtra currently has 36 districts across 6 administrative divisions.',
      },
      {
        q: 'Who is known as the "Father of the Indian Constitution"?',
        options: ['Dr. Rajendra Prasad', 'Dr. B. R. Ambedkar', 'Mahatma Gandhi', 'Jawaharlal Nehru'],
        ans: 'B',
        exp: 'Dr. B. R. Ambedkar chaired the Drafting Committee of the Indian Constitution.',
      },
      {
        q: 'What is the square root of 196?',
        options: ['12', '13', '14', '16'],
        ans: 'C',
        exp: '14 × 14 = 196.',
      },
      {
        q: 'Ajanta and Ellora caves are located in which district of Maharashtra?',
        options: ['Jalgaon', 'Chhatrapati Sambhajinagar (Aurangabad)', 'Beed', 'Satara'],
        ans: 'B',
        exp: 'Both UNESCO World Heritage sites are in Chhatrapati Sambhajinagar district.',
      },
      {
        q: 'Which river flows through the city of Pune?',
        options: ['Panchganga', 'Mula-Mutha', 'Tapi', 'Bhima'],
        ans: 'B',
        exp: 'The Mula and Mutha rivers meet in Pune and flow as Mula-Mutha.',
      },
      {
        q: 'Which fort is known as the "Birthplace of Chhatrapati Shivaji Maharaj"?',
        options: ['Raigad', 'Pratapgad', 'Shivneri', 'Torna'],
        ans: 'C',
        exp: 'Chhatrapati Shivaji Maharaj was born at Shivneri Fort near Junnar.',
      },
      {
        q: 'Calculate: 25% of 240 =',
        options: ['50', '55', '60', '65'],
        ans: 'C',
        exp: '25% is one-fourth, so 240 / 4 = 60.',
      },
    ],
  },
  {
    categorySlug: 'current-affairs-gk',
    slug: 'daily-current-affairs-gk-quiz-01',
    title: 'Daily Current Affairs & GK Quiz',
    description: 'Daily general knowledge covering Indian History, Geography, and Civics.',
    mode: 'DAILY_QUIZ',
    durationMinutes: 10,
    positiveMarks: 2,
    negativeMarks: 0.5,
    questions: [
      {
        q: 'Which is the largest ocean on Earth?',
        options: ['Atlantic Ocean', 'Indian Ocean', 'Arctic Ocean', 'Pacific Ocean'],
        ans: 'D',
        exp: 'The Pacific Ocean covers about one-third of Earth’s surface.',
      },
      {
        q: 'Which country is known as the "Land of the Rising Sun"?',
        options: ['China', 'South Korea', 'Japan', 'Thailand'],
        ans: 'C',
        exp: 'Japan is traditionally known as the Land of the Rising Sun.',
      },
      {
        q: 'What is the capital of Australia?',
        options: ['Sydney', 'Melbourne', 'Canberra', 'Perth'],
        ans: 'C',
        exp: 'Canberra is the capital city of Australia.',
      },
      {
        q: 'Which Indian space agency launched the Chandrayaan-3 mission?',
        options: ['DRDO', 'ISRO', 'BARC', 'HAL'],
        ans: 'B',
        exp: 'ISRO successfully landed Chandrayaan-3 near the Moon’s south pole in 2023.',
      },
      {
        q: 'Who is the Supreme Commander of the Indian Armed Forces?',
        options: ['Prime Minister', 'Defence Minister', 'President of India', 'Chief of Defence Staff'],
        ans: 'C',
        exp: 'Under Article 53(2), the President of India is the Supreme Commander.',
      },
      {
        q: 'Which is the smallest state of India by area?',
        options: ['Sikkim', 'Goa', 'Tripura', 'Mizoram'],
        ans: 'B',
        exp: 'Goa is the smallest Indian state by geographical area.',
      },
      {
        q: 'In which city is the headquarters of the United Nations (UN) located?',
        options: ['Geneva', 'Paris', 'New York', 'London'],
        ans: 'C',
        exp: 'The UN headquarters is located in New York City, USA.',
      },
      {
        q: 'Which national park is famous for the one-horned rhinoceros?',
        options: ['Jim Corbett', 'Kaziranga', 'Gir', 'Bandipur'],
        ans: 'B',
        exp: 'Kaziranga National Park in Assam hosts the majority of the world’s one-horned rhinos.',
      },
      {
        q: 'Which river is the longest in the world?',
        options: ['Amazon', 'Nile', 'Yangtze', 'Mississippi'],
        ans: 'B',
        exp: 'The Nile River in Africa is traditionally recognized as the longest river.',
      },
      {
        q: 'Who won the Nobel Peace Prize from India in 2014?',
        options: ['Amartya Sen', 'Kailash Satyarthi', 'C. V. Raman', 'Mother Teresa'],
        ans: 'B',
        exp: 'Kailash Satyarthi won the 2014 Nobel Peace Prize alongside Malala Yousafzai.',
      },
      {
        q: 'Which planet has the most prominent ring system in our solar system?',
        options: ['Jupiter', 'Saturn', 'Uranus', 'Neptune'],
        ans: 'B',
        exp: 'Saturn is famous for its bright, extensive ring system.',
      },
      {
        q: 'What is the currency of Japan?',
        options: ['Won', 'Yuan', 'Yen', 'Ringgit'],
        ans: 'C',
        exp: 'The official currency of Japan is the Japanese Yen (JPY).',
      },
    ],
  },
];

async function main() {
  const admin = await prisma.userProfile.findFirst({
    where: { userRoles: { some: { role: { name: 'ADMIN' } } } },
  });
  const actorId = admin?.id ?? null;

  for (const ex of EXAMS) {
    const existing = await prisma.exam.findUnique({ where: { slug: ex.slug } });
    if (existing) {
      console.log(`Skipped (already exists): ${ex.title}`);
      continue;
    }

    const cat = await prisma.category.findUnique({ where: { slug: ex.categorySlug } });
    const maxMarks = ex.questions.length * ex.positiveMarks;

    const createdExam = await prisma.exam.create({
        data: {
          category: cat ? { connect: { id: cat.id } } : undefined,
          slug: ex.slug,
          mode: ex.mode,
          status: 'PUBLISHED',
          durationSeconds: ex.durationMinutes * 60,
          totalQuestions: ex.questions.length,
          maxMarks,
          passingMarks: 40,
        },
      });

      const version = await prisma.examVersion.create({
        data: {
          examId: createdExam.id,
          versionNumber: 1,
          title: ex.title,
          description: ex.description,
        },
      });

      const sectionMap = new Map<string, string>();
      if (ex.sections && ex.sections.length > 0) {
        let sOrder = 1;
        for (const s of ex.sections) {
          const sec = await prisma.examSection.create({
            data: {
              examVersionId: version.id,
              title: s.title,
              displayOrder: sOrder++,
              durationSeconds: s.durationMinutes ? s.durationMinutes * 60 : null,
            },
          });
          sectionMap.set(s.title, sec.id);
        }
      }

      let qOrder = 1;
      for (const item of ex.questions) {
        const createdQ = await prisma.question.create({
          data: {
            categoryId: cat?.id ?? null,
            defaultMarks: ex.positiveMarks,
            negativeMarks: ex.negativeMarks,
            publicationStatus: 'PUBLISHED',
            reviewStatus: 'APPROVED',
            createdBy: actorId ?? undefined,
            versions: {
              create: {
                versionNumber: 1,
                createdBy: actorId ?? undefined,
                translations: {
                  create: [
                    {
                      language: 'en',
                      questionText: item.q,
                      explanationText: item.exp,
                    },
                  ],
                },
                options: {
                  create: [
                    { optionKey: 'A', displayOrder: 0, translations: { create: [{ language: 'en', text: item.options[0] }] } },
                    { optionKey: 'B', displayOrder: 1, translations: { create: [{ language: 'en', text: item.options[1] }] } },
                    { optionKey: 'C', displayOrder: 2, translations: { create: [{ language: 'en', text: item.options[2] }] } },
                    { optionKey: 'D', displayOrder: 3, translations: { create: [{ language: 'en', text: item.options[3] }] } },
                  ],
                },
                correctOptions: { create: { optionKey: item.ans } },
              },
            },
          },
          include: { versions: true },
        });

        const qvId = createdQ.versions[0]?.id;
        if (qvId) {
          await prisma.examQuestion.create({
            data: {
              examVersionId: version.id,
              sectionId: item.section ? (sectionMap.get(item.section) ?? null) : null,
              questionVersionId: qvId,
              displayOrder: qOrder++,
            },
          });
        }
    }

    console.log(`Created & published: ${ex.title} (${ex.questions.length} questions)`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
