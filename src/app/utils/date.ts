export const todayInDhaka = () => {
    const dhaka = new Date(Date.now() + 6 * 60 * 60 * 1000);
    return new Date(dhaka.toISOString().slice(0, 10));
};
