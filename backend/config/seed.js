import crypto from 'crypto';
import { User } from '../model/User.js';
import { ProviderProfile } from '../model/ProviderProfile.js';
import { Service } from '../model/Service.js';
import { Booking } from '../model/Booking.js';
import { WalletTransaction } from '../model/WalletTransaction.js';
import { Counter } from '../model/Counter.js';

function getSeedPassword() {
  const configured = process.env.SEED_DEMO_PASSWORD?.trim();
  if (configured && configured !== 'MY_SEED_DEMO_PASSWORD') {
    return configured;
  }
  return crypto.randomBytes(24).toString('hex');
}

const DUMMY_CUSTOMERS = [
  {
    name: 'Ayesha Siddiqui',
    email: 'ayesha.siddiqui@sahulat.pk',
    role: 'Customer',
    phone: '+92 300 4128890',
    city: 'Lahore',
    area: 'DHA Phase 5',
    walletBalance: 18500,
  },
  {
    name: 'Zainab Khan',
    email: 'zainab.khan@sahulat.pk',
    role: 'Customer',
    phone: '+92 321 9087123',
    city: 'Karachi',
    area: 'Clifton Block 4',
    walletBalance: 15000,
  },
  {
    name: 'Hamza Ali',
    email: 'hamza.ali@sahulat.pk',
    role: 'Customer',
    phone: '+92 333 5544112',
    city: 'Islamabad',
    area: 'F-7 Markaz',
    walletBalance: 12500,
  },
  {
    name: 'Fatima Noor',
    email: 'fatima.noor@sahulat.pk',
    role: 'Customer',
    phone: '+92 302 7788991',
    city: 'Lahore',
    area: 'Gulberg III',
    walletBalance: 20000,
  },
  {
    name: 'Saad Ahmed',
    email: 'saad.ahmed@sahulat.pk',
    role: 'Customer',
    phone: '+92 345 6612309',
    city: 'Rawalpindi',
    area: 'Bahria Town',
    walletBalance: 10000,
  },
];

export async function ensureDummyCustomers() {
  const catalogPassword = getSeedPassword();
  let inserted = 0;

  for (const item of DUMMY_CUSTOMERS) {
    const exists = await User.findOne({ email: item.email }).select('_id').lean();
    if (!exists) {
      await User.create({
        ...item,
        password: catalogPassword,
      });
      inserted += 1;
    }
  }
  return inserted;
}

export async function createExtraDummyCustomers(count = 3) {
  const catalogPassword = getSeedPassword();
  const samplePool = [
    { name: 'Mariam Tariq', city: 'Lahore', area: 'Model Town', phone: '+92 301 4412098' },
    { name: 'Bilal Aslam', city: 'Karachi', area: 'DHA Phase 6', phone: '+92 322 8891204' },
    { name: 'HiraMansoor', city: 'Islamabad', area: 'F-10 Markaz', phone: '+92 334 1120945' },
    { name: 'Usman Raza', city: 'Rawalpindi', area: 'Saddar', phone: '+92 315 7723401' },
    { name: 'Sana Javed', city: 'Lahore', area: 'Johar Town', phone: '+92 346 9981203' },
  ];

  const batchTag = Date.now().toString().slice(-5);
  const created = [];
  for (let i = 0; i < count; i += 1) {
    const template = samplePool[i % samplePool.length];
    const cleanSlug = template.name.toLowerCase().replace(/[^a-z0-9]+/g, '.');
    const user = await User.create({
      name: template.name.replace(/([a-z])([A-Z])/g, '$1 $2'),
      email: `${cleanSlug}.${batchTag}.${i + 1}@sahulat.pk`,
      password: catalogPassword,
      role: 'Customer',
      phone: template.phone,
      city: template.city,
      area: template.area,
      walletBalance: 15000,
    });
    created.push(user);
  }
  return created;
}

export async function seedDatabaseIfEmpty() {
  await ensureDummyCustomers();

  const serviceCount = await Service.countDocuments();
  if (serviceCount > 0) {
    return;
  }

  const catalogPassword = getSeedPassword();
  const customer = await User.findOne({ email: 'ayesha.siddiqui@sahulat.pk' });

  // Seed representative Pakistani service providers
  const [acProviderUser, elecProviderUser, healthProviderUser, cleanProviderUser, pendingProviderUser] =
    await User.create([
      {
        name: 'Tariq Mahmood',
        email: 'tariq.cooling@sahulat.pk',
        password: catalogPassword,
        role: 'Provider',
        phone: '+92 321 4451902',
        city: 'Lahore',
        area: 'Gulberg III',
        walletBalance: 4200,
      },
      {
        name: 'Bilal Raza',
        email: 'bilal.solar@sahulat.pk',
        password: catalogPassword,
        role: 'Provider',
        phone: '+92 333 9182741',
        city: 'Islamabad',
        area: 'F-7 Markaz',
        walletBalance: 3500,
      },
      {
        name: 'Nurse Sana Farooq',
        email: 'sana.care@sahulat.pk',
        password: catalogPassword,
        role: 'Provider',
        phone: '+92 301 8234410',
        city: 'Karachi',
        area: 'Clifton Block 4',
        walletBalance: 6000,
      },
      {
        name: 'Hamza Sheikh',
        email: 'hamza.clean@sahulat.pk',
        password: catalogPassword,
        role: 'Provider',
        phone: '+92 345 7710293',
        city: 'Lahore',
        area: 'Model Town',
        walletBalance: 2500,
      },
      {
        name: 'Usman Ghani',
        email: 'usman.plumbing@sahulat.pk',
        password: catalogPassword,
        role: 'Provider',
        phone: '+92 312 5509182',
        city: 'Rawalpindi',
        area: 'Bahria Town',
        walletBalance: 0,
      },
    ]);

  const [acProfile, elecProfile, healthProfile, cleanProfile, pendingProfile] =
    await ProviderProfile.create([
      {
        user: acProviderUser._id,
        businessName: 'Mahmood Climate & AC Care',
        category: 'AC & Cooling',
        city: 'Lahore',
        areas: ['Gulberg III', 'DHA Phase 5', 'Model Town'],
        experienceYears: 9,
        hourlyRate: 2200,
        bio: 'Inverter AC master servicing, gas refilling, and seasonal pressure washing across central Lahore.',
        verificationStatus: 'Verified',
        isVerified: true,
        rating: 4.9,
        completedJobs: 148,
        documents: [
          {
            title: 'TEVTA HVAC Master Certification',
            fileName: 'tevta-hvac-cert.jpg',
            mimeType: 'image/jpeg',
            url: '/src/assets/images/service_plumbing_ac_1796540216545.jpg',
            size: 245120,
          },
        ],
      },
      {
        user: elecProviderUser._id,
        businessName: 'Raza Electrical & Solar Solutions',
        category: 'Electrical & Solar',
        city: 'Islamabad',
        areas: ['F-7 Markaz', 'F-10 Markaz', 'DHA Phase 2'],
        experienceYears: 7,
        hourlyRate: 1800,
        bio: 'PEC-certified residential wiring, UPS inverter setup, and solar net-metering maintenance.',
        verificationStatus: 'Verified',
        isVerified: true,
        rating: 4.8,
        completedJobs: 112,
        documents: [
          {
            title: 'Electrical Wireman License',
            fileName: 'wireman-license.jpg',
            mimeType: 'image/jpeg',
            url: '/src/assets/images/service_electrical_repair_1796540216171.jpg',
            size: 198400,
          },
        ],
      },
      {
        user: healthProviderUser._id,
        businessName: 'Al-Shifa Home Nursing & Vitals',
        category: 'Home Healthcare',
        city: 'Karachi',
        areas: ['Clifton Block 4', 'DHA Phase 6', 'PECHS'],
        experienceYears: 8,
        hourlyRate: 2800,
        bio: 'PNC-registered home nursing, post-operative dressing, IV therapy, and elder vitals monitoring.',
        verificationStatus: 'Verified',
        isVerified: true,
        rating: 5.0,
        completedJobs: 204,
        documents: [
          {
            title: 'PNC Registered Nurse Credential',
            fileName: 'pnc-nurse-id.jpg',
            mimeType: 'image/jpeg',
            url: '/src/assets/images/service_home_health_1796540215267.jpg',
            size: 210300,
          },
        ],
      },
      {
        user: cleanProviderUser._id,
        businessName: 'PakClean Deep Sanitization',
        category: 'Deep Cleaning',
        city: 'Lahore',
        areas: ['Model Town', 'Gulberg III', 'Johar Town'],
        experienceYears: 5,
        hourlyRate: 3500,
        bio: 'Hospital-grade kitchen degreasing, sofa steam extraction, and full-home deep cleaning.',
        verificationStatus: 'Verified',
        isVerified: true,
        rating: 4.7,
        completedJobs: 89,
        documents: [
          {
            title: 'Commercial Hygiene Permit',
            fileName: 'hygiene-permit.jpg',
            mimeType: 'image/jpeg',
            url: '/src/assets/images/service_home_cleaning_1796540216327.jpg',
            size: 184220,
          },
        ],
      },
      {
        user: pendingProviderUser._id,
        businessName: 'Ghani Rapid Plumbing & Motors',
        category: 'Plumbing',
        city: 'Rawalpindi',
        areas: ['Bahria Town', 'Chaklala Scheme III'],
        experienceYears: 4,
        hourlyRate: 1500,
        bio: 'Water motor repair, underground leak detection, and sanitary fittings installation.',
        verificationStatus: 'Pending',
        isVerified: false,
        rating: 4.6,
        completedJobs: 0,
        documents: [
          {
            title: 'CNIC & Trade Reference Document',
            fileName: 'trade-verification-kit.jpg',
            mimeType: 'image/jpeg',
            url: '/src/assets/images/service_plumbing_ac_1796540216545.jpg',
            size: 176500,
          },
        ],
      },
    ]);

  const services = await Service.create([
    {
      title: 'Split & Inverter AC Master Jet Service',
      slug: 'split-inverter-ac-master-jet-service',
      category: 'AC & Cooling',
      description:
        'Complete indoor coil jet wash, outdoor condenser flush, drain line clearing, and cooling pressure check.',
      basePrice: 2200,
      durationMinutes: 90,
      city: 'Lahore',
      areasAvailable: ['Gulberg III', 'DHA Phase 5', 'Model Town'],
      imageUrl: '/src/assets/images/hero_sahulat_home_1796540215648.jpg',
      provider: acProviderUser._id,
      providerProfile: acProfile._id,
      highlights: ['Waterproof service jacket', '90-day leakage guarantee', 'Pressure gauge check'],
    },
    {
      title: 'Home UPS, Inverter & Breaker Inspection',
      slug: 'home-ups-inverter-breaker-inspection',
      category: 'Electrical & Solar',
      description:
        'Load balancing, DB board safety audit, UPS battery terminal servicing, and surge protection setup.',
      basePrice: 1800,
      durationMinutes: 75,
      city: 'Islamabad',
      areasAvailable: ['F-7 Markaz', 'F-10 Markaz', 'DHA Phase 2'],
      imageUrl: '/src/assets/images/service_electrical_repair_1796540216171.jpg',
      provider: elecProviderUser._id,
      providerProfile: elecProfile._id,
      highlights: ['Digital multimeter diagnostics', 'PEC-compliant earthing check', 'Transparent spare parts'],
    },
    {
      title: 'Home Nursing Visit & Elder Vitals Care',
      slug: 'home-nursing-visit-elder-vitals-care',
      category: 'Home Healthcare',
      description:
        'Qualified PNC-registered nurse home visit for blood pressure, blood glucose, wound dressing, and medication tracking.',
      basePrice: 2800,
      durationMinutes: 60,
      city: 'Karachi',
      areasAvailable: ['Clifton Block 4', 'DHA Phase 6', 'PECHS'],
      imageUrl: '/src/assets/images/service_home_health_1796540215267.jpg',
      provider: healthProviderUser._id,
      providerProfile: healthProfile._id,
      highlights: ['Female & male PNC nurses', 'Sterile consumables included', 'Digital vitals log'],
    },
    {
      title: 'Kitchen & Marble Deep Sanitization',
      slug: 'kitchen-marble-deep-sanitization',
      category: 'Deep Cleaning',
      description:
        'Hood degreasing, cabinet interior scrubbing, countertop sanitization, and steam disinfection.',
      basePrice: 3500,
      durationMinutes: 150,
      city: 'Lahore',
      areasAvailable: ['Model Town', 'Gulberg III', 'Johar Town'],
      imageUrl: '/src/assets/images/service_home_cleaning_1796540216327.jpg',
      provider: cleanProviderUser._id,
      providerProfile: cleanProfile._id,
      highlights: ['Food-safe sanitizers', '2-person trained crew', 'Zero residue finish'],
    },
    {
      title: 'Concealed Pipe Leak & Geyser Tune-Up',
      slug: 'concealed-pipe-leak-geyser-tune-up',
      category: 'Plumbing',
      description:
        'Pressure testing for bathroom/kitchen leaks, mixer cartridge replacement, and instant geyser descaling.',
      basePrice: 1600,
      durationMinutes: 75,
      city: 'Lahore',
      areasAvailable: ['Gulberg III', 'DHA Phase 5', 'Johar Town'],
      imageUrl: '/src/assets/images/service_plumbing_ac_1796540216545.jpg',
      provider: acProviderUser._id,
      providerProfile: acProfile._id,
      highlights: ['Digital pressure gauge test', 'No unnecessary tile breaking', 'Brass fitting options'],
    },
    {
      title: 'Solar Panel Cleaning & MPPT Efficiency Check',
      slug: 'solar-panel-cleaning-mppt-check',
      category: 'Electrical & Solar',
      description:
        'De-ionized soft-brush solar array wash plus inverter DC string voltage and MPPT efficiency verification.',
      basePrice: 2600,
      durationMinutes: 90,
      city: 'Islamabad',
      areasAvailable: ['F-7 Markaz', 'F-10 Markaz', 'DHA Phase 2'],
      imageUrl: '/src/assets/images/service_electrical_repair_1796540216171.jpg',
      provider: elecProviderUser._id,
      providerProfile: elecProfile._id,
      highlights: ['Soft-bristle non-scratch wash', 'Inverter string report', 'Up to 12kW systems'],
    },
    {
      title: 'Automatic Washing Machine & Fridge Repair',
      slug: 'automatic-washing-machine-fridge-repair',
      category: 'Appliance Repair',
      description:
        'Front-load washer drum diagnostics, PCB inspection, and inverter refrigerator compressor check.',
      basePrice: 1900,
      durationMinutes: 90,
      city: 'Lahore',
      areasAvailable: ['Model Town', 'DHA Phase 5', 'Gulberg III'],
      imageUrl: '/src/assets/images/service_plumbing_ac_1796540216545.jpg',
      provider: cleanProviderUser._id,
      providerProfile: cleanProfile._id,
      highlights: ['Original spare sourcing', 'On-site PCB testing', '30-day service warranty'],
    },
    {
      title: 'Post-Surgery Physiotherapy & Mobility Session',
      slug: 'post-surgery-physiotherapy-session',
      category: 'Home Healthcare',
      description:
        'Guided home physiotherapy session for knee, shoulder, and spine recovery with licensed therapist.',
      basePrice: 3200,
      durationMinutes: 60,
      city: 'Karachi',
      areasAvailable: ['Clifton Block 4', 'DHA Phase 6', 'PECHS'],
      imageUrl: '/src/assets/images/service_home_health_1796540215267.jpg',
      provider: healthProviderUser._id,
      providerProfile: healthProfile._id,
      highlights: ['Custom recovery plan', 'Portable TENS/ultrasound', 'Progress notes shared'],
    },
  ]);

  const year = new Date().getFullYear();
  await Counter.findOneAndUpdate(
    { _id: `booking_${year}` },
    { $set: { seq: 4 } },
    { upsert: true }
  );
  await Counter.findOneAndUpdate(
    { _id: `receipt_${year}` },
    { $set: { seq: 2 } },
    { upsert: true }
  );

  const [b1] = await Booking.create([
    {
      trackingNumber: `SH-${year}-0001`,
      customer: customer._id,
      provider: acProviderUser._id,
      providerProfile: acProfile._id,
      service: services[0]._id,
      serviceTitle: services[0].title,
      category: services[0].category,
      city: 'Lahore',
      area: 'DHA Phase 5',
      address: 'House 42-B, Street 9, DHA Phase 5, Lahore',
      scheduledDate: '2026-12-06',
      scheduledSlot: '11:00 AM - 01:00 PM',
      notes: 'Lounge 1.5 ton inverter AC making slight vibration noise.',
      amount: 2200,
      status: 'Completed',
      paymentStatus: 'Paid',
      paidAt: new Date(Date.now() - 86400000),
      receiptNumber: `RCP-${year}-0001`,
      statusHistory: [
        {
          status: 'Requested',
          note: `Booking SH-${year}-0001 created by Ayesha Siddiqui.`,
          updatedBy: customer._id,
          updatedByName: customer.name,
          updatedByRole: 'Customer',
          timestamp: new Date(Date.now() - 172800000),
        },
        {
          status: 'Accepted',
          note: 'Technician Tariq Mahmood confirmed slot.',
          updatedBy: acProviderUser._id,
          updatedByName: acProviderUser.name,
          updatedByRole: 'Provider',
          timestamp: new Date(Date.now() - 150000000),
        },
        {
          status: 'On the way',
          note: 'Departed from Gulberg III.',
          updatedBy: acProviderUser._id,
          updatedByName: acProviderUser.name,
          updatedByRole: 'Provider',
          timestamp: new Date(Date.now() - 110000000),
        },
        {
          status: 'In Progress',
          note: 'Indoor blower jet-wash and gas pressure check started.',
          updatedBy: acProviderUser._id,
          updatedByName: acProviderUser.name,
          updatedByRole: 'Provider',
          timestamp: new Date(Date.now() - 95000000),
        },
        {
          status: 'Completed',
          note: 'Cooling restored to 8.2C vent output. Job signed off.',
          updatedBy: acProviderUser._id,
          updatedByName: acProviderUser.name,
          updatedByRole: 'Provider',
          timestamp: new Date(Date.now() - 88000000),
        },
      ],
    },
    {
      trackingNumber: `SH-${year}-0002`,
      customer: customer._id,
      provider: elecProviderUser._id,
      providerProfile: elecProfile._id,
      service: services[1]._id,
      serviceTitle: services[1].title,
      category: services[1].category,
      city: 'Islamabad',
      area: 'F-7 Markaz',
      address: 'Street 14, Sector F-7/2, Islamabad',
      scheduledDate: '2026-12-07',
      scheduledSlot: '02:00 PM - 04:00 PM',
      notes: 'Main breaker tripping intermittently on UPS changeover.',
      amount: 1800,
      status: 'On the way',
      paymentStatus: 'Unpaid',
      statusHistory: [
        {
          status: 'Requested',
          note: `Booking SH-${year}-0002 created by Ayesha Siddiqui.`,
          updatedBy: customer._id,
          updatedByName: customer.name,
          updatedByRole: 'Customer',
          timestamp: new Date(Date.now() - 43200000),
        },
        {
          status: 'Accepted',
          note: 'Assigned senior wireman Bilal Raza.',
          updatedBy: elecProviderUser._id,
          updatedByName: elecProviderUser.name,
          updatedByRole: 'Provider',
          timestamp: new Date(Date.now() - 21600000),
        },
        {
          status: 'On the way',
          note: 'En route with thermal & multimeter kit.',
          updatedBy: elecProviderUser._id,
          updatedByName: elecProviderUser.name,
          updatedByRole: 'Provider',
          timestamp: new Date(Date.now() - 3600000),
        },
      ],
    },
    {
      trackingNumber: `SH-${year}-0003`,
      customer: customer._id,
      provider: healthProviderUser._id,
      providerProfile: healthProfile._id,
      service: services[2]._id,
      serviceTitle: services[2].title,
      category: services[2].category,
      city: 'Karachi',
      area: 'Clifton Block 4',
      address: 'Apartment 7C, Marine Promenade, Clifton Block 4, Karachi',
      scheduledDate: '2026-12-08',
      scheduledSlot: '09:00 AM - 11:00 AM',
      notes: 'Morning fasting blood sugar & BP monitoring for grandmother.',
      amount: 2800,
      status: 'Accepted',
      paymentStatus: 'Paid',
      paidAt: new Date(Date.now() - 18000000),
      receiptNumber: `RCP-${year}-0002`,
      statusHistory: [
        {
          status: 'Requested',
          note: `Booking SH-${year}-0003 created by Ayesha Siddiqui.`,
          updatedBy: customer._id,
          updatedByName: customer.name,
          updatedByRole: 'Customer',
          timestamp: new Date(Date.now() - 28000000),
        },
        {
          status: 'Accepted',
          note: 'Nurse Sana Farooq confirmed morning slot.',
          updatedBy: healthProviderUser._id,
          updatedByName: healthProviderUser.name,
          updatedByRole: 'Provider',
          timestamp: new Date(Date.now() - 20000000),
        },
      ],
    },
    {
      trackingNumber: `SH-${year}-0004`,
      customer: customer._id,
      provider: cleanProviderUser._id,
      providerProfile: cleanProfile._id,
      service: services[3]._id,
      serviceTitle: services[3].title,
      category: services[3].category,
      city: 'Lahore',
      area: 'Gulberg III',
      address: 'Flat 302, Liberty Residences, Gulberg III, Lahore',
      scheduledDate: '2026-12-09',
      scheduledSlot: '11:00 AM - 01:00 PM',
      notes: 'Pre-event kitchen deep sanitization.',
      amount: 3500,
      status: 'Requested',
      paymentStatus: 'Unpaid',
      statusHistory: [
        {
          status: 'Requested',
          note: `Booking SH-${year}-0004 created by Ayesha Siddiqui.`,
          updatedBy: customer._id,
          updatedByName: customer.name,
          updatedByRole: 'Customer',
          timestamp: new Date(Date.now() - 7200000),
        },
      ],
    },
  ]);

  await WalletTransaction.create([
    {
      user: customer._id,
      booking: b1._id,
      type: 'Debit',
      amount: 2200,
      balanceBefore: 20700,
      balanceAfter: 18500,
      idempotencyKey: `seed-pay-${b1._id}`,
      receiptNumber: `RCP-${year}-0001`,
      description: `Payment for ${b1.serviceTitle} (${b1.trackingNumber})`,
    },
  ]);
}
