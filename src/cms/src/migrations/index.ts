import * as migration_20261209_114702_initial from './20261209_114702_initial';
import * as migration_20261214_084806_front_page_entry_cards from './20261214_084806_front_page_entry_cards';
import * as migration_20261215_095221_make_sap_user_id_optional from './20261215_095221_make_sap_user_id_optional';
import * as migration_20261215_151459_principle_area_team from './20261215_151459_principle_area_team';
import * as migration_20261215_161548_add_page_texts from './20261215_161548_add_page_texts';
import * as migration_20261216_091723_add_portfolio_management from './20261216_091723_add_portfolio_management';
import * as migration_20261216_093224_add_focus_areas from './20261216_093224_add_focus_areas';
import * as migration_20261216_111830_add_tool_responsible from './20261216_111830_add_tool_responsible';
import * as migration_20261217_072025_add_hr_role from './20261217_072025_add_hr_role';
import * as migration_20261217_095003_add_concept_source from './20261217_095003_add_concept_source';
import * as migration_20261217_113637_add_new_team_feedback from './20261217_113637_add_new_team_feedback';
import * as migration_20261217_123238_add_statements from './20261217_123238_add_statements';
import * as migration_20261218_065349_styringsfundament_design from './20261218_065349_styringsfundament_design';
import * as migration_20261218_075300_add_new_tool_feedback from './20261218_075300_add_new_tool_feedback';
import * as migration_20261218_082101_remove_tool_url from './20261218_082101_remove_tool_url';
import * as migration_20261218_102901_add_team_user_groups from './20261218_102901_add_team_user_groups';
import * as migration_20261218_105907_add_team_types_page_text from './20261218_105907_add_team_types_page_text';
import * as migration_20261218_111708_mandate_publish_draft from './20261218_111708_mandate_publish_draft';
import * as migration_20261218_135819_add_membership_contribution from './20261218_135819_add_membership_contribution';
import * as migration_20261221_070005_pages from './20261221_070005_pages';
import * as migration_20261221_122440_add_focus_areas_intro from './20261221_122440_add_focus_areas_intro';
import * as migration_20261221_124252_add_portfolio_model from './20261221_124252_add_portfolio_model';
import * as migration_20261221_130559_portfolio_fixed_levels from './20261221_130559_portfolio_fixed_levels';
import * as migration_20261222_113456_add_focus_area_responsible from './20261222_113456_add_focus_area_responsible';
import * as migration_20261223_074336_add_focus_areas_text_before_figure from './20261223_074336_add_focus_areas_text_before_figure';
import * as migration_20261228_061006_feedback_subject from './20261228_061006_feedback_subject';
import * as migration_20261228_072525_new_tool_link_label from './20261228_072525_new_tool_link_label';
import * as migration_20261228_103505_add_person_inactive_since from './20261228_103505_add_person_inactive_since';
import * as migration_20261228_113056_concept_sources from './20261228_113056_concept_sources';
import * as migration_20261230_073319_add_trash from './20261230_073319_add_trash';

export const migrations = [
  {
    up: migration_20261209_114702_initial.up,
    down: migration_20261209_114702_initial.down,
    name: '20261209_114702_initial',
  },
  {
    up: migration_20261214_084806_front_page_entry_cards.up,
    down: migration_20261214_084806_front_page_entry_cards.down,
    name: '20261214_084806_front_page_entry_cards',
  },
  {
    up: migration_20261215_095221_make_sap_user_id_optional.up,
    down: migration_20261215_095221_make_sap_user_id_optional.down,
    name: '20261215_095221_make_sap_user_id_optional',
  },
  {
    up: migration_20261215_151459_principle_area_team.up,
    down: migration_20261215_151459_principle_area_team.down,
    name: '20261215_151459_principle_area_team',
  },
  {
    up: migration_20261215_161548_add_page_texts.up,
    down: migration_20261215_161548_add_page_texts.down,
    name: '20261215_161548_add_page_texts',
  },
  {
    up: migration_20261216_091723_add_portfolio_management.up,
    down: migration_20261216_091723_add_portfolio_management.down,
    name: '20261216_091723_add_portfolio_management',
  },
  {
    up: migration_20261216_093224_add_focus_areas.up,
    down: migration_20261216_093224_add_focus_areas.down,
    name: '20261216_093224_add_focus_areas',
  },
  {
    up: migration_20261216_111830_add_tool_responsible.up,
    down: migration_20261216_111830_add_tool_responsible.down,
    name: '20261216_111830_add_tool_responsible',
  },
  {
    up: migration_20261217_072025_add_hr_role.up,
    down: migration_20261217_072025_add_hr_role.down,
    name: '20261217_072025_add_hr_role',
  },
  {
    up: migration_20261217_095003_add_concept_source.up,
    down: migration_20261217_095003_add_concept_source.down,
    name: '20261217_095003_add_concept_source',
  },
  {
    up: migration_20261217_113637_add_new_team_feedback.up,
    down: migration_20261217_113637_add_new_team_feedback.down,
    name: '20261217_113637_add_new_team_feedback',
  },
  {
    up: migration_20261217_123238_add_statements.up,
    down: migration_20261217_123238_add_statements.down,
    name: '20261217_123238_add_statements',
  },
  {
    up: migration_20261218_065349_styringsfundament_design.up,
    down: migration_20261218_065349_styringsfundament_design.down,
    name: '20261218_065349_styringsfundament_design',
  },
  {
    up: migration_20261218_075300_add_new_tool_feedback.up,
    down: migration_20261218_075300_add_new_tool_feedback.down,
    name: '20261218_075300_add_new_tool_feedback',
  },
  {
    up: migration_20261218_082101_remove_tool_url.up,
    down: migration_20261218_082101_remove_tool_url.down,
    name: '20261218_082101_remove_tool_url',
  },
  {
    up: migration_20261218_102901_add_team_user_groups.up,
    down: migration_20261218_102901_add_team_user_groups.down,
    name: '20261218_102901_add_team_user_groups',
  },
  {
    up: migration_20261218_105907_add_team_types_page_text.up,
    down: migration_20261218_105907_add_team_types_page_text.down,
    name: '20261218_105907_add_team_types_page_text',
  },
  {
    up: migration_20261218_111708_mandate_publish_draft.up,
    down: migration_20261218_111708_mandate_publish_draft.down,
    name: '20261218_111708_mandate_publish_draft',
  },
  {
    up: migration_20261218_135819_add_membership_contribution.up,
    down: migration_20261218_135819_add_membership_contribution.down,
    name: '20261218_135819_add_membership_contribution',
  },
  {
    up: migration_20261221_070005_pages.up,
    down: migration_20261221_070005_pages.down,
    name: '20261221_070005_pages',
  },
  {
    up: migration_20261221_122440_add_focus_areas_intro.up,
    down: migration_20261221_122440_add_focus_areas_intro.down,
    name: '20261221_122440_add_focus_areas_intro',
  },
  {
    up: migration_20261221_124252_add_portfolio_model.up,
    down: migration_20261221_124252_add_portfolio_model.down,
    name: '20261221_124252_add_portfolio_model',
  },
  {
    up: migration_20261221_130559_portfolio_fixed_levels.up,
    down: migration_20261221_130559_portfolio_fixed_levels.down,
    name: '20261221_130559_portfolio_fixed_levels',
  },
  {
    up: migration_20261222_113456_add_focus_area_responsible.up,
    down: migration_20261222_113456_add_focus_area_responsible.down,
    name: '20261222_113456_add_focus_area_responsible',
  },
  {
    up: migration_20261223_074336_add_focus_areas_text_before_figure.up,
    down: migration_20261223_074336_add_focus_areas_text_before_figure.down,
    name: '20261223_074336_add_focus_areas_text_before_figure',
  },
  {
    up: migration_20261228_061006_feedback_subject.up,
    down: migration_20261228_061006_feedback_subject.down,
    name: '20261228_061006_feedback_subject',
  },
  {
    up: migration_20261228_072525_new_tool_link_label.up,
    down: migration_20261228_072525_new_tool_link_label.down,
    name: '20261228_072525_new_tool_link_label',
  },
  {
    up: migration_20261228_103505_add_person_inactive_since.up,
    down: migration_20261228_103505_add_person_inactive_since.down,
    name: '20261228_103505_add_person_inactive_since',
  },
  {
    up: migration_20261228_113056_concept_sources.up,
    down: migration_20261228_113056_concept_sources.down,
    name: '20261228_113056_concept_sources',
  },
  {
    up: migration_20261230_073319_add_trash.up,
    down: migration_20261230_073319_add_trash.down,
    name: '20261230_073319_add_trash'
  },
];
