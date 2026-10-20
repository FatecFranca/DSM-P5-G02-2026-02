import { NativeTabs } from 'expo-router/native-tabs';

import { Palette } from '@/constants/theme';

export default function TabsLayout() {
  return (
    <NativeTabs tintColor={Palette.navy} tabBarRespectsIMEInsets>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Início</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="house" md="home" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="proposicoes">
        <NativeTabs.Trigger.Label>Proposições</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="doc.text" md="description" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="representantes">
        <NativeTabs.Trigger.Label>Representantes</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.2" md="people" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="temas">
        <NativeTabs.Trigger.Label>Temas</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="book" md="menu_book" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="afinidade">
        <NativeTabs.Trigger.Label>Atuação por temas</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="safari" md="explore" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
