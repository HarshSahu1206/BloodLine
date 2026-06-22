import { calculateDistance } from './utils';

export interface Donor {
  id: string;
  latitude: number | null;
  longitude: number | null;
  blood_group: string;
  is_eligible: boolean;
  last_donation_date: string | null;
  gender?: string;
  email?: string;
  phone?: string;
}

export interface MatchingResult {
  id: string;
  distance: number;
  email?: string;
  phone?: string;
}

export class DonorMatchingService {
  /**
   * Get compatible blood types for a given requested type
   */
  static getCompatibleBloodTypes(requestedType: string): string[] {
    const compatibilities: Record<string, string[]> = {
      'A+': ['A+', 'A-', 'O+', 'O-'],
      'O+': ['O+', 'O-'],
      'B+': ['B+', 'B-', 'O+', 'O-'],
      'AB+': ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
      'A-': ['A-', 'O-'],
      'O-': ['O-'],
      'B-': ['B-', 'O-'],
      'AB-': ['AB-', 'A-', 'B-', 'O-']
    };
    return compatibilities[requestedType] || [requestedType];
  }

  /**
   * Filter and rank donors based on strict rules
   */
  static findMatches(
    donors: Donor[],
    request: {
      latitude: number;
      longitude: number;
      bloodGroup: string;
      radiusKm?: number;
      requesterId: string;
    }
  ): MatchingResult[] {
    const { latitude, longitude, bloodGroup, radiusKm = 50, requesterId } = request;
    const compatibleTypes = this.getCompatibleBloodTypes(bloodGroup);

    // 1. Initial Filtering
    const eligibleDonors = donors.filter(donor => {
      // Must not be the requester
      if (donor.id === requesterId) return false;

      // Must have location
      if (donor.latitude === null || donor.longitude === null) return false;

      // Must be compatible blood group
      if (!compatibleTypes.includes(donor.blood_group)) return false;

      // Must be explicitly eligible (checked on their profile)
      if (!donor.is_eligible) return false;

      // Last donation date check (3 months for male, 4 months for female)
      if (donor.last_donation_date) {
        const lastDonation = new Date(donor.last_donation_date);
        const monthsPassed = (Date.now() - lastDonation.getTime()) / (1000 * 60 * 60 * 24 * 30.44);
        
        // Strict fallback logic: assume 4 months if gender unknown to be safe
        const requiredMonths = donor.gender === 'Female' ? 4 : donor.gender === 'Male' ? 3 : 4;
        
        if (monthsPassed < requiredMonths) return false;
      }

      return true;
    });

    // 2. Calculate Distance & Rank
    const rankedDonors = eligibleDonors
      .map(donor => ({
        id: donor.id,
        email: donor.email,
        phone: donor.phone,
        distance: calculateDistance(
          latitude,
          longitude,
          Number(donor.latitude),
          Number(donor.longitude)
        )
      }))
      // 3. Filter by Radius
      .filter(d => d.distance <= radiusKm)
      // 4. Sort Closest First
      .sort((a, b) => a.distance - b.distance);

    return rankedDonors;
  }
}
