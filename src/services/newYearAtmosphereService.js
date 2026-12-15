import db from '../db';

export const NEW_YEAR_ATMOSPHERE_SETTING_KEY = 'newYearAtmosphereEnabled';
export const NEW_YEAR_ATMOSPHERE_INTRO_SEEN_KEY = 'newYearAtmosphereIntroSeen';
export const NEW_YEAR_ATMOSPHERE_CHANGE_EVENT = 'new-year-atmosphere-setting-changed';

export const getNewYearAtmosphereEnabled = async () => {
  try {
    const setting = await db.settings.get(NEW_YEAR_ATMOSPHERE_SETTING_KEY);
    return setting?.value !== false;
  } catch (error) {
    console.warn('New Year atmosphere setting read failed; using the default.', error);
    return true;
  }
};

export const setNewYearAtmosphereEnabled = async (enabled) => {
  const value = Boolean(enabled);
  await db.settings.put({
    key: NEW_YEAR_ATMOSPHERE_SETTING_KEY,
    value,
  });

  window.dispatchEvent(new CustomEvent(NEW_YEAR_ATMOSPHERE_CHANGE_EVENT, {
    detail: { enabled: value },
  }));

  return value;
};

export const getNewYearAtmosphereIntroSeen = async () => {
  try {
    const setting = await db.settings.get(NEW_YEAR_ATMOSPHERE_INTRO_SEEN_KEY);
    return setting?.value === true;
  } catch (error) {
    console.warn('New Year atmosphere intro state read failed; showing it once.', error);
    return false;
  }
};

export const markNewYearAtmosphereIntroSeen = async () => {
  await db.settings.put({
    key: NEW_YEAR_ATMOSPHERE_INTRO_SEEN_KEY,
    value: true,
  });
};
