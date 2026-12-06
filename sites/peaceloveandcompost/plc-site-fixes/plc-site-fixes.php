<?php
/**
 * Plugin Name: PLC Site Fixes
 * Description: Small fixes for Peace Love & Compost. Removes the duplicate <title> tag that WordPress core prints for block themes when Yoast SEO already prints one, picks the current month's planting guide for the homepage lead, and shows the month guides' titled card images in post lists.
 * Version: 1.2.1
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


/*
 * Card images: wherever a month guide is shown as a card (homepage lead,
 * homepage grid, category, tag and search pages), it shows a version of its
 * painted cover with "What to plant in {Month}, Central Texas" on it. Every
 * other caller of get_post_thumbnail_id() gets the real featured image: the
 * guide's own page (its banner and social image), feeds, Yoast's XML
 * sitemaps, wp-admin and the REST API.
 */
function plc_card_image_ids() {
	// Post ID of the month guide => attachment ID of its titled card image.
	// July (post 189) keeps its photo and has no card image.
	return array(
		1246 => 1530, // January
		1261 => 1531, // February
		1266 => 1532, // March
		1267 => 1533, // April
		1268 => 1534, // May
		1269 => 1535, // June
		1270 => 1536, // August
		1271 => 1537, // September
		1272 => 1538, // October
		1273 => 1539, // November
		1245 => 1540, // December
	);
}

add_filter(
	'post_thumbnail_id',
	function ( $thumbnail_id, $post ) {
		if ( is_admin() || ( defined( 'REST_REQUEST' ) && REST_REQUEST ) ) {
			return $thumbnail_id;
		}
		// Only list pages show cards. Yoast's sitemap requests can look like
		// the home page, so they're excluded by their query var.
		if ( is_feed() || get_query_var( 'sitemap' ) || get_query_var( 'xsl' ) ) {
			return $thumbnail_id;
		}
		if ( ! ( is_home() || is_front_page() || is_archive() || is_search() ) ) {
			return $thumbnail_id;
		}
		$post = get_post( $post );
		if ( ! $post ) {
			return $thumbnail_id;
		}
		$cards = plc_card_image_ids();
		if ( empty( $cards[ $post->ID ] ) ) {
			return $thumbnail_id;
		}
		return wp_attachment_is_image( $cards[ $post->ID ] ) ? $cards[ $post->ID ] : $thumbnail_id;
	},
	10,
	2
);
