const fs = require('fs');
const { createClient } = require('@supabase/supabase-js');

const envFile = fs.readFileSync('.env.local', 'utf8');
const env = {};
envFile.split('\n').forEach(line => {
  const match = line.match(/^([^=]+)=(.*)$/);
  if (match) env[match[1]] = match[2].trim();
});

const supabase = createClient(env['NEXT_PUBLIC_SUPABASE_URL'], env['NEXT_PUBLIC_SUPABASE_ANON_KEY']);

async function check() {
  const { data: eligible } = await supabase.from('donors').select('*').eq('is_eligible', true);
  
  eligible.forEach(d => {
    let monthsPassed = Infinity;
    if (d.last_donation_date) {
      const lastDonation = new Date(d.last_donation_date);
      monthsPassed = (Date.now() - lastDonation.getTime()) / (1000 * 60 * 60 * 24 * 30.44);
    }
    const requiredMonths = d.gender === 'Female' ? 4 : d.gender === 'Male' ? 3 : 4;
    console.log(`Donor ${d.id}: Last Donation: ${d.last_donation_date}, Months Passed: ${monthsPassed.toFixed(2)}, Required: ${requiredMonths}, PASSES: ${monthsPassed >= requiredMonths}`);
  });
}

check();
