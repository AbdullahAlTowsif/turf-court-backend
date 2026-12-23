export const todayInDhaka = () => {
    const dhaka = new Date(Date.now() + 6 * 60 * 60 * 1000);
    return new Date(dhaka.toISOString().slice(0, 10));
};

// converts a Dhaka date and hour into the real moment in time
export const slotTime = (date: Date, hour: number) => 
    new Date(date.getTime() + (hour - 6) * 60 * 60 * 1000);
