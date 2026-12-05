<?php
/**
 * Plugin Name: PLC Site Fixes
 * Description: Small fixes for Peace Love & Compost. Removes the duplicate <title> tag that WordPress core prints for block themes when Yoast SEO already prints one, and picks the current month's planting guide for the homepage lead.
 * Version: 1.1.1
 * Author: Peace Love & Compost
 * Requires at least: 6.1
 * Requires PHP: 7.4
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/*
 * Block themes (Riverbank) get their <title> from core's
 * _block_template_render_title_tag(), which core hooks to wp_head while it
 * loads the block template, after Yoast has already set up its own <title>.
 * The result is two <title> tags. Remove core's only while Yoast is active,
 * so the site still gets a title if Yoast is ever turned off.
 */
add_action(
	'wp_head',
	function () {
		if ( defined( 'WPSEO_VERSION' ) ) {
			remove_action( 'wp_head', '_block_template_render_title_tag', 1 );
		}
	},
	0
);

/*
 * Homepage lead: the front-page template has a Query Loop with queryId 4242
 * that shows one post. It always shows the current month's planting guide
 * (site timezone), so the lead changes on the 1st with no manual step.
 * The same guide is left out of the main post grid so it isn't shown twice.
 */
const PLC_LEAD_QUERY_ID = 4242;

function plc_current_month_guide_id() {
	// Month number => post ID of "What to Plant in {Month} in Central Texas".
	// July is post 189, the retitled 2023 post at its old slug.
	$guides = array(
		1  => 1246,
		2  => 1261,
		3  => 1266,
		4  => 1267,
		5  => 1268,
		6  => 1269,
		7  => 189,
		8  => 1270,
		9  => 1271,
		10 => 1272,
		11 => 1273,
		12 => 1245,
	);
	$id = $guides[ (int) wp_date( 'n' ) ] ?? 0;
	return ( $id && 'publish' === get_post_status( $id ) ) ? $id : 0;
}

add_filter(
	'query_loop_block_query_vars',
	function ( $query, $block, $page ) {
		if ( (int) ( $block->context['queryId'] ?? 0 ) !== PLC_LEAD_QUERY_ID ) {
			return $query;
		}
		$id = plc_current_month_guide_id();
		// Lead shows on the first page of the homepage only, and never on a
		// later page of its own query.
		$first_page                   = ! is_paged() && 1 === (int) $page;
		$query['post__in']            = ( $id && $first_page ) ? array( $id ) : array( 0 );
		$query['posts_per_page']      = 1;
		$query['ignore_sticky_posts'] = true;
		$query['offset']              = 0;
		return $query;
	},
	10,
	3
);

add_action(
	'pre_get_posts',
	function ( $q ) {
		if ( is_admin() || ! $q->is_main_query() || ! $q->is_home() ) {
			return;
		}
		$id = plc_current_month_guide_id();
		if ( $id ) {
			$q->set( 'post__not_in', array_merge( (array) $q->get( 'post__not_in' ), array( $id ) ) );
		}
	}
);
