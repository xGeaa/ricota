import { forwardRef, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { Icon, type IconName } from './Icon';
import { IconButton } from './IconButton';
import { Text } from './Text';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string | null;
  hint?: string;
  icon?: IconName;
  /** Adds a show/hide toggle for passwords. */
  secure?: boolean;
  multiline?: boolean;
  testID?: string;
}

export type TextInputRef = ComponentRef<typeof TextInput>;

export const TextField = forwardRef<TextInputRef, TextFieldProps>(function TextField(
  { label, error, hint, icon, secure, multiline, onFocus, onBlur, testID, ...rest },
  ref,
) {
  const { t } = useTranslation();
  const { colors, radii, spacing, typography } = useTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);

  const border = error ? colors.danger : focused ? colors.accent : colors.borderStrong;

  return (
    <View style={{ gap: spacing.xs }}>
      <Text variant="label" color="textMuted" nativeID={testID ? `${testID}-label` : undefined}>
        {label}
      </Text>
      <View
        style={[
          styles.box,
          {
            borderColor: border,
            borderRadius: radii.md,
            backgroundColor: colors.surfaceSunken,
            minHeight: multiline ? 112 : 52,
            paddingHorizontal: spacing.md,
            alignItems: multiline ? 'flex-start' : 'center',
          },
        ]}>
        {icon ? (
          <View style={multiline ? { paddingTop: spacing.md } : null}>
            <Icon name={icon} size={20} color={focused ? 'accentStrong' : 'textSubtle'} />
          </View>
        ) : null}
        <TextInput
          ref={ref}
          testID={testID}
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          placeholderTextColor={colors.textSubtle}
          selectionColor={colors.accent}
          cursorColor={colors.accent}
          secureTextEntry={secure ? hidden : false}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          maxFontSizeMultiplier={1.6}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            styles.input,
            typography.body,
            { color: colors.text, paddingVertical: multiline ? spacing.md : spacing.sm },
          ]}
          {...rest}
        />
        {secure ? (
          <IconButton
            icon={hidden ? 'eye-outline' : 'eye-off-outline'}
            label={hidden ? t('auth.showPassword') : t('auth.hidePassword')}
            onPress={() => setHidden((h) => !h)}
            size={40}
            color="textSubtle"
          />
        ) : null}
      </View>
      {error ? (
        <View style={styles.message} accessibilityLiveRegion="polite">
          <Icon name="alert-circle-outline" size={16} color="danger" />
          <Text variant="caption" color="danger" style={styles.messageText}>
            {error}
          </Text>
        </View>
      ) : hint ? (
        <Text variant="caption" color="textSubtle">
          {hint}
        </Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  box: { flexDirection: 'row', borderWidth: 1.5, gap: 8 },
  input: { flex: 1, minHeight: 44 },
  message: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  messageText: { flex: 1 },
});
