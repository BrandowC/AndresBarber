import { Alert as RNAlert, AlertButton, Platform } from 'react-native';

/**
 * Alert.alert no existe en la web. En la PWA usamos los diálogos del navegador:
 * - un botón: alert()
 * - varios botones: confirm() → acepta = botón que no es "cancel"/"No" (el último con onPress)
 */
function webAlert(title: string, message?: string, buttons?: AlertButton[]) {
  const text = [title, message].filter(Boolean).join('\n\n');
  const actions = (buttons ?? []).filter((b) => b.onPress);
  if (!buttons || buttons.length < 2 || actions.length === 0) {
    window.alert(text);
    buttons?.[0]?.onPress?.();
    return;
  }
  const ok = window.confirm(text);
  if (ok) actions[actions.length - 1].onPress?.();
  else buttons.find((b) => b.style === 'cancel')?.onPress?.();
}

export const Alert = {
  alert: (title: string, message?: string, buttons?: AlertButton[]) =>
    Platform.OS === 'web' ? webAlert(title, message, buttons) : RNAlert.alert(title, message, buttons),
};
