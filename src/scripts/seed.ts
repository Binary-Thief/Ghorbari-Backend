import { connectDatabase, disconnectDatabase } from '../config/database';
import { Property } from '../models/Property.model';
import { User } from '../models/User.model';
import { hashPassword } from '../utils/password';
import { logger } from '../utils/logger';

async function seed(): Promise<void> {
  await connectDatabase();

  let demoUser = await User.findOne({ email: 'demo@ghorbari.app' });
  if (!demoUser) {
    demoUser = await User.create({
      fullName: 'Ghorbari Demo User',
      email: 'demo@ghorbari.app',
      phone: '+8801711000000',
      passwordHash: await hashPassword('DemoPass123'),
      isEmailVerified: true,
      isPhoneVerified: true,
      language: 'en',
    });
    logger.info('Created demo user: demo@ghorbari.app / DemoPass123');
  }

  const existingCount = await Property.countDocuments();
  if (existingCount === 0) {
    await Property.insertMany([
      {
        ownerId: demoUser._id,
        refId: 'GHB-SEED01',
        title: 'Modern Duplex House',
        type: 'House',
        purpose: 'For Sale',
        price: 8500000,
        city: 'Dhaka',
        location: 'Dhanmondi, Dhaka',
        beds: 3,
        baths: 2,
        balconies: 2,
        sqft: 1350,
        areaUnit: 'Sq-ft',
        description:
          'A beautiful duplex house in Dhanmondi with modern design, spacious rooms and a peaceful environment. Close to top schools and shopping centers.',
        features: ['Parking', 'Lift', 'Garden', 'Gated Community', 'Air Condition', 'Security'],
        developer: 'Ghorbari Verified Listing',
        buildingName: 'Dhanmondi Lake View',
        floorLevel: 'Mid–High Floor',
        facingView: 'South',
        furnishing: 'Semi-Furnished',
        completionStatus: 'Ready to Move',
        listedBy: 'Owner',
        agentName: demoUser.fullName,
        agentPhone: demoUser.phone,
        agentWhatsApp: demoUser.phone,
        isFeatured: true,
      },
      {
        ownerId: demoUser._id,
        refId: 'GHB-SEED02',
        title: 'Luxury Gulshan Villa',
        type: 'Duplex',
        purpose: 'For Sale',
        price: 12500000,
        city: 'Dhaka',
        location: 'Gulshan, Dhaka',
        beds: 4,
        baths: 3,
        balconies: 3,
        sqft: 2400,
        areaUnit: 'Sq-ft',
        description:
          'A luxury duplex residence in Gulshan with modern architecture, private parking, and 24/7 security.',
        features: ['Parking', 'Gated Community', 'Air Condition', 'Security'],
        developer: 'Ghorbari Verified Listing',
        buildingName: 'Gulshan Crest',
        floorLevel: '5th Floor',
        facingView: 'South',
        furnishing: 'Furnished',
        completionStatus: 'Ready to Move',
        listedBy: 'Owner',
        agentName: demoUser.fullName,
        agentPhone: demoUser.phone,
        agentWhatsApp: demoUser.phone,
        isFeatured: true,
      },
      {
        ownerId: demoUser._id,
        refId: 'GHB-SEED03',
        title: 'Premium Banani Apartment',
        type: 'Apartment',
        purpose: 'For Rent',
        price: 75000,
        advanceDeposit: 150000,
        serviceCharge: '৳ 8,000/mo',
        city: 'Dhaka',
        location: 'Banani, Dhaka',
        beds: 3,
        baths: 3,
        balconies: 2,
        sqft: 1850,
        areaUnit: 'Sq-ft',
        description:
          'Exquisite high-rise apartment in Banani offering panoramic city views and 24/7 generator backup.',
        features: ['Lift', 'Parking', 'Security', 'Air Condition', 'Generator Backup'],
        developer: 'Ghorbari Verified Listing',
        buildingName: 'Banani Heights',
        floorLevel: '8th Floor',
        facingView: 'East',
        furnishing: 'Semi-Furnished',
        completionStatus: 'Ready to Move',
        listedBy: 'Owner',
        agentName: demoUser.fullName,
        agentPhone: demoUser.phone,
        agentWhatsApp: demoUser.phone,
        isFeatured: true,
      },
    ]);
    logger.info('Seeded 3 sample Dhaka properties');
  } else {
    logger.info(`Skipping property seed (${existingCount} properties already exist)`);
  }

  await disconnectDatabase();
}

seed().catch((err) => {
  logger.error('Seed failed', { error: err instanceof Error ? err.message : String(err) });
  process.exit(1);
});
