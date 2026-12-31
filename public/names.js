const moods = ['Burnt', 'Sleepy', 'Late', 'Tired', 'Soggy', 'Stuck', 'Grumpy', 'Lost', 'Overcooked', 'Unpaid', 'Confused', 'Half-Eaten', 'Leaky', 'Loud', 'Bored', 'Spilled', 'Dramatic', 'Forgotten'];
const things = ['Dosa', 'Auto', 'Vadai', 'Pressure Cooker', 'Ceiling Fan', 'Filter Coffee', 'Town Bus', 'Umbrella', 'Coconut', 'Buffalo', 'Idli', 'Left Slipper', 'Mosquito', 'Rickshaw', 'Pickle', 'Crow', 'Parotta', 'Water Tank'];

export const PROMPT = { rant: 'So today, my landlord…', advice: 'Never lend your charger to…' };

const pick = list => list[Math.floor(Math.random() * list.length)];

export const randomName = () => `${pick(moods)} ${pick(things)}`;
