export const createOrderedWriter = () => {
  const pending = new Map();
  return (key, write) => {
    const previous = pending.get(key) || Promise.resolve();
    const current = previous.catch(() => {}).then(write);
    pending.set(key, current);
    const cleanup = () => {
      if (pending.get(key) === current) pending.delete(key);
    };
    current.then(cleanup, cleanup);
    return current;
  };
};
