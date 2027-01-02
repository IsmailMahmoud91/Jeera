import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { buildingTitle, statusTag } from '@/components/BuildingCard';
import { DirectoryLinks } from '@/components/DirectoryRow';
import { Facade, litWindows } from '@/components/Logo';
import { BackLink, Button, Card, Loading, Screen, T, Tag } from '@/components/ui';
import { api } from '@/data/api';
import { KIND_LABEL } from '@/data/types';
import type { Building } from '@/data/types';
import { colors, radius, toArabicDigits } from '@/theme';

const SCOPE: Record<Building['kind'], string> = {
  compound: 'المجموعة دي لملاك وسكان العمارة دي بس: متابعة التنفيذ ومعاد الاستلام.',
  standalone: 'المجموعة دي للعمارة دي بس: متابعة البنا والتشطيب، وبعد السكن الصيانة واتحاد الملاك.',
};

export default function BuildingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [building, setBuilding] = useState<Building | null | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    api
      .getBuilding(id)
      .then((b) => alive && setBuilding(b))
      .catch(() => alive && setBuilding(null));
    return () => {
      alive = false;
    };
  }, [id]);

  if (building === undefined)
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  if (building === null) {
    return (
      <Screen>
        <BackLink />
        <T weight="bold" size={22}>
          ما قدرناش نفتح العمارة دي
        </T>
        <T color={colors.muted}>ممكن تكون اتشالت، أو النت مقطوع. ارجع وجرّب تاني.</T>
      </Screen>
    );
  }

  const tag = statusTag(building);
  const hasGroup = building.members > 0;
  const dateLabel =
    building.status !== 'under_construction' ? 'الحالة' : building.kind === 'standalone' ? 'تسليم الأرض' : 'الاستلام المتوقع';

  return (
    <Screen scroll style={{ gap: 16 }}>
      <BackLink />
      <View style={{ gap: 8 }}>
        <View style={styles.head}>
          <Facade lit={litWindows(building.members)} size={72} ground={colors.surface} />
          {tag ? <Tag label={tag.label} tone={tag.tone} /> : null}
        </View>
        <T weight="bold" size={26}>
          {buildingTitle(building)}
        </T>
      </View>
      <DirectoryLinks
        projectId={building.projectId}
        projectName={building.place}
        city={building.city}
        area={building.area}
        developerId={building.developerId}
        developer={building.subtitle}
      />
      <View style={styles.facts}>
        <Card style={styles.fact}>
          <T size={12} color={colors.muted}>
            النوع
          </T>
          <T weight="semi">{KIND_LABEL[building.kind]}</T>
        </Card>
        <Card style={styles.fact}>
          <T size={12} color={colors.muted}>
            {dateLabel}
          </T>
          <T weight="semi">{building.delivery ?? (building.status === 'delivered' ? 'متسلّمة' : building.status ? 'تحت الإنشاء' : 'مش مؤكدة')}</T>
        </Card>
      </View>
      <View style={styles.group}>
        <T weight="semi" size={18} color={colors.onPrimary}>
          {hasGroup ? `${toArabicDigits(building.members)} جار منوّرين في المجموعة` : 'لسه ضلمة: مفيش مجموعة لحد دلوقتي'}
        </T>
        <T size={15} color={colors.onPrimary}>
          {SCOPE[building.kind]}
        </T>
        <Button
          variant="onPrimary"
          label={hasGroup ? 'اطلب الانضمام' : 'ابدأ المجموعة وابقى المشرف'}
          onPress={() => router.push({ pathname: '/join/[id]', params: { id: building.id } })}
        />
        <T size={14} color={colors.onPrimary}>
          {hasGroup ? 'الشات بيتفتح لك بعد ما المشرف يوافق.' : 'أول واحد يعمل المجموعة بيبقى المشرف.'}
        </T>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  facts: { flexDirection: 'row', gap: 10 },
  fact: { flex: 1, gap: 2, padding: 12, paddingHorizontal: 14 },
  group: { gap: 12, padding: 18, borderRadius: radius.xl, backgroundColor: colors.primary },
});
