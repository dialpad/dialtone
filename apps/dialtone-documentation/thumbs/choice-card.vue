<!--
  Thumbnail override for DtChoiceCard.
  The wall's slug resolves to DtChoiceCard, which only renders inside its group,
  so this shows a group: three cards, the middle one selected, no legend.
-->
<template>
  <dt-box inline-size="450">
    <dt-choice-card-group
      model-value="team"
      legend="Choose a plan"
      :show-label="false"
    >
      <dt-choice-card
        value="starter"
        label="Starter"
      />
      <dt-choice-card
        value="team"
        label="Team"
      />
      <dt-choice-card
        value="business"
        label="Business"
      />
    </dt-choice-card-group>
  </dt-box>
</template>
