import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { font, type, useDesign } from '../constants/design';
import { useTheme } from '../contexts/ThemeContext';
import { useUPSData } from '../services/upsService';
import { show } from '../services/format';
import { reading } from '../services/upsLimits';
import { LinkNotice } from '../components/device/LinkNotice';
import { Lamp, TypePlate } from '../components/device/Gauges';
import { Screen } from '../components/device/Screen';

/** ViewPower sends these settings as label keys such as "[label.enable]". */
const switchState = (value?: string) => (/enable/i.test(value ?? '') ? 'on' : /disable/i.test(value ?? '') ? 'off' : 'unknown');

/** The type plate of the UPS and its own switches. */
export default function HardwareDetailsScreen() {
  const d = useDesign();
  const { t, i18n } = useTranslation();
  const { serverIp, upsModel, upsTopology } = useTheme();
  const { data, isLoading, isError } = useUPSData(serverIp);
  const info = isError ? undefined : data?.workInfo;

  if (!data || !info) return <Screen back bare title={t('hardware.about')}><LinkNotice loading={isLoading} /></Screen>;

  const kind = info.morphological?.trim();
  const plate: [string, string | undefined][] = [
    ['type', kind && t(`hardware.types.${kind.toLowerCase()}`, { defaultValue: kind })],
    ['topology', upsTopology],
    ['phases', info.ioPhase],
    ['current', info.outputCurrent ? `${show(reading(info.outputCurrent), 1, i18n.language)} A` : undefined],
    ['rating', info.outputRatingVoltage ? `${info.outputRatingVoltage} V` : undefined],
    ['port', data.portName],
    ['computer', data.hostName],
    ['software', data.version],
  ];

  return (
    <Screen back bare title={t('hardware.about')}>
      <TypePlate
        title={upsModel}
        rows={plate.flatMap(([key, value]): [string, string][] => (value ? [[t(`hardware.plate.${key}`), value]] : []))}
      />
      <View>
        {(['autoReboot', 'ecomode', 'converterMode'] as const).map((key) => {
          const state = switchState(info[key]);
          return <Lamp key={key} name={t(`hardware.names.${key}`)} state={t(`hardware.${state}`)} on={state === 'on'} />;
        })}
      </View>
      <Text style={[styles.note, { color: d.sub }]}>{t('diagnostics.note')}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  note: { fontFamily: font.regular, fontSize: type.label, lineHeight: 24 },
});
