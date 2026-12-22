import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const MATERIALS: Array<{
  group: string;
  title: string;
  description: string;
}> = [
  {
    group: 'MPSC Exams',
    title: 'Maharashtra Administrative Structure (6 Divisions, 36 Districts)',
    description: `## At a Glance
- Total Administrative Divisions: 6
- Total Districts: 36
- Largest District by Area: Ahmednagar (Ahilyanagar)
- Highest Peak: Kalsubai (1,646 m) in Sahyadri range
- State Formation Day: 1 May 1960 (First CM: Yashwantrao Chavan)

## The 6 Administrative Divisions
- Konkan Division (7 districts): Mumbai City, Mumbai Suburban, Thane, Palghar, Raigad, Ratnagiri, Sindhudurg
- Pune Division (5 districts): Pune, Satara, Sangli, Solapur, Kolhapur
- Nashik Division (5 districts): Nashik, Dhule, Nandurbar, Jalgaon, Ahmednagar
- Chhatrapati Sambhajinagar Division (8 districts): Largest by number of districts
- Amravati Division (5 districts): Amravati, Akola, Buldhana, Washim, Yavatmal
- Nagpur Division (6 districts): Nagpur, Wardha, Bhandara, Gondia, Chandrapur, Gadchiroli

## Key Exam Points
- Mumbai City and Mumbai Suburban are the smallest districts by area.
- Chhatrapati Sambhajinagar division has the maximum number of districts (8).
- Lonar Crater Lake is located in Buldhana district (Amravati division).
- Girna Dam is located on the Girna River in Nashik district.`,
  },
  {
    group: 'MPSC Exams',
    title: 'Chhatrapati Shivaji Maharaj & Ashtapradhan Council',
    description: `## At a Glance
- Birthplace: Shivneri Fort (near Junnar, Pune)
- Coronation Year: 6 June 1674 at Raigad Fort
- Title Assumed: Chhatrapati
- Governing Council: Ashtapradhan (8 Ministers)

## Ashtapradhan Ministers
- Peshwa (Mukhya Pradhan): Prime Minister & General Administration
- Amatya (Majumdar): Finance & Accounts
- Mantri (Waqia-Navis): Intelligence & Court Records
- Sachiv (Shurnavis): Official Correspondence
- Sumant (Dabir): Foreign Affairs
- Senapati (Sar-i-Naubat): Commander-in-Chief
- Panditrao: Religious & Charitable Affairs
- Nyayadhish: Chief Justice

## Key Exam Points
- The Satyashodhak Samaj was founded later in Pune in 1873 by Mahatma Jyotirao Phule.
- Raigad Fort served as the capital of the Maratha Empire after the 1674 coronation.`,
  },
  {
    group: 'SSC Exams',
    title: 'Quantitative Aptitude: Essential Formulas & Shortcuts',
    description: `## Percentages & Ratios
- To find X% of Y: (X / 100) × Y
- Profit % = (Profit / Cost Price) × 100
- Loss % = (Loss / Cost Price) × 100
- Sum of interior angles of a triangle is always 180°

## Speed, Distance & Time
- Speed = Distance / Time
- Convert km/h to m/s: multiply by 5/18
- Convert m/s to km/h: multiply by 18/5
- Time taken by a train of length L to pass a pole = L / Speed

## Simple & Compound Interest
- Simple Interest (SI) = (P × R × T) / 100
- Compound Interest Amount A = P × (1 + R/100)^T
- CI = A − P

## Quick Practice Tip
- Always check units (meters vs km, seconds vs hours) before plugging values into formulas.`,
  },
  {
    group: 'Railway Exams',
    title: 'General Science Quick Revision: Physics & Chemistry',
    description: `## Important SI Units
- Electric Current: Ampere (A)
- Potential Difference: Volt (V)
- Electrical Resistance: Ohm (Ω)
- Power: Watt (W)
- Atmospheric Pressure Instrument: Barometer

## Chemistry Essentials
- Common Salt: Sodium Chloride (NaCl)
- Chemical Symbol of Gold: Au (Latin: aurum)
- pH of Pure Water: 7 (Neutral)
- Liquid Metal at Room Temperature: Mercury (Hg)
- Inert Gas in Electric Bulbs: Argon (prevents tungsten oxidation)

## Indian Railways Static GK
- First Passenger Train: Bombay (Bori Bunder) to Thane on 16 April 1853
- Central Railway HQ: Mumbai CSMT
- Longest Railway Platform: Sri Siddharoodha Swamiji Hubballi Junction`,
  },
  {
    group: 'Banking Exams',
    title: 'RBI Monetary Policy & Banking Terms Cheat Sheet',
    description: `## Core Monetary Policy Terms
- CRR (Cash Reserve Ratio): Percentage of deposits commercial banks must keep with RBI as cash.
- SLR (Statutory Liquidity Ratio): Percentage held by banks in liquid assets (gold, government securities).
- Repo Rate: Rate at which RBI lends short-term funds to commercial banks.
- Reverse Repo Rate: Rate at which RBI borrows money from commercial banks.

## Payment & Regulatory Bodies
- NEFT: National Electronic Funds Transfer
- UPI: Unified Payments Interface (developed by NPCI)
- IFSC Code: 11-character alphanumeric branch identifier
- KYC: Know Your Customer
- SEBI: Regulates stock and capital markets in India
- NABARD: Headquartered in Mumbai; supports agriculture & rural development

## Key Exam Points
- Reserve Bank of India (RBI) headquarters is in Mumbai (shifted from Kolkata in 1937).
- State Bank of India (SBI) is the largest public sector bank in India.`,
  },
  {
    group: 'Police Bharti',
    title: 'Maharashtra State Symbols & Police GK Notes',
    description: `## State Symbols of Maharashtra
- State Animal: Indian Giant Squirrel (Shekru)
- State Bird: Yellow-footed Green Pigeon (Harial)
- State Tree: Mango (Amba)
- State Flower: Jarul (Pride of India)

## Important Police & Geography Facts
- Maharashtra Police Academy (MPA): Located in Nashik
- National Emergency Helpline: 112 (along with 100 for police)
- Total Districts in Maharashtra: 36
- Largest District by Area: Ahmednagar (Ahilyanagar)
- River Flowing Through Pune: Mula-Mutha
- Ajanta & Ellora Caves: Chhatrapati Sambhajinagar district

## Key Exam Points
- Dr. B. R. Ambedkar chaired the Drafting Committee of the Indian Constitution.
- Article 17 of the Constitution abolishes untouchability.`,
  },
];

async function main() {
  for (const item of MATERIALS) {
    let folder = await prisma.materialFolder.findFirst({
      where: { name: { equals: item.group, mode: 'insensitive' } },
    });
    if (!folder) {
      folder = await prisma.materialFolder.create({
        data: { name: item.group },
      });
      console.log(`Created group: ${item.group}`);
    }

    const existing = await prisma.studyMaterial.findFirst({
      where: { title: item.title, folderId: folder.id },
    });
    if (existing) {
      console.log(`Skipped (exists): ${item.title}`);
      continue;
    }

    await prisma.studyMaterial.create({
      data: {
        folderId: folder.id,
        title: item.title,
        description: item.description,
        materialType: 'NOTES',
        accessType: 'FREE',
        isPublished: true,
        versions: {
          create: {
            versionNumber: 1,
            storageKey: 'note://in-app',
            externalUrl: null,
          },
        },
      },
    });
    console.log(`Created note: [${item.group}] ${item.title}`);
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
