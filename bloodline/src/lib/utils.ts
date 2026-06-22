
import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

/**
 * Calculates the distance between two points on Earth in kilometers using the Haversine formula.
 */
export function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371; // Earth's radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

/**
 * Checks if a donor is eligible based on their last donation date and gender.
 * Females: > 4 months (120 days)
 * Males/Others: > 3 months (90 days)
 */
export function isDonorEligibleByDate(lastDonationDate: string | null | undefined, gender: string): boolean {
    if (!lastDonationDate) return true; // Never donated before

    const lastDonation = new Date(lastDonationDate);
    const currentDate = new Date();
    
    // Calculate the difference in milliseconds
    const diffTime = Math.abs(currentDate.getTime() - lastDonation.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 

    if (gender === 'Female') {
        return diffDays > 120; // 4 months
    } else {
        return diffDays > 90; // 3 months
    }
}
