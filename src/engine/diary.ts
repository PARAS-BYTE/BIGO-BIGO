export const diary: Array<{ tag: string; line: string }> = [
  {
    tag: 'Stolen Pics',
    line: "Dekh yaar, yeh photos teri bina pooche chura li — uske liye sorry, par sab tere liye hi kiya hai... so that's okay!",
  },
  {
    tag: 'Old Vault',
    line: 'Waise isse bhi achi aur purani photos thi mere paas teri, par ab woh sab ghar par drive mein stored hain.',
  },
  {
    tag: 'No Balance',
    line: 'Aur haan, phone mein recharge bhi nahi tha call karne ka...',
  },
  {
    tag: 'Wish',
    line: 'BTW — Happy Birthday, legend!',
  },
  {
    tag: 'Treat Pending',
    line: 'Ab toh partyyy banti hai bhai, bhai... partieee!',
  },
];

export function ageToday(birthday: string): string {
  const [birthYear, birthMonth, birthDay] = birthday.split('-').map(Number);
  const today = new Date();
  let years = today.getFullYear() - birthYear;
  let months = today.getMonth() + 1 - birthMonth;
  let days = today.getDate() - birthDay;
  if (days < 0) {
    months -= 1;
    days += new Date(today.getFullYear(), today.getMonth(), 0).getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  return `${years} years, ${months} months, ${days} days old today`;
}
