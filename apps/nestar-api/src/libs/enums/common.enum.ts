import { registerEnumType } from '@nestjs/graphql';

export enum Message {
	SOMETHING_WENT_WRONG = 'Something went wrong!',
	NO_DATA_FOUND = 'No data found!',
	CREATE_FAILED = 'Create failed!',
	UPDATE_FAILED = 'Update failed!',
	REMOVE_FAILED = 'Remove failed!',
	UPLOAD_FAILED = 'Upload failed!',
	BAD_REQUEST = 'Bad Request!',

	USED_MEMBER_NICK_OR_PHONE = 'Already used member nick or phone!',
	NO_MEMBER_NICK = 'No member with that member nick!',
	BLOCKED_USER = 'You have been blocked!',
	WRONG_PASSWORD = 'Wrong password, please try again!',
	NOT_AUTHENTICATED = 'You are not authenticated, please login first!',
	TOKEN_NOT_EXIST = 'Bearer Token is not provided!',
	ONLY_SPECIFIC_ROLES_ALLOWED = 'Allowed only for members with specific roles!',
	NOT_ALLOWED_REQUEST = 'Not Allowed Request!',
	PROVIDE_ALLOWED_FORMAT = 'Please provide jpg, jpeg or png images!',
	SELF_SUBSCRIPTION_DENIED = 'Self Subscription denied!',
	ALREADY_SUBSCRIBED = 'You are already following this user.',
	SEARCH_FAILED = 'Failed to retrieve notices. Please try again later.',

	// ===== ElectraHub specific =====
	SHOP_NOT_VERIFIED = 'Shop is not verified yet!',
	SHOP_ALREADY_VERIFIED = 'Shop is already verified!',
	SHOP_VERIFICATION_REQUIRED = 'Shop verification required!',
	ONLY_SHOP_ALLOWED = 'Only verified shops are allowed!',

	PRODUCT_NOT_APPROVED = 'Product is not approved yet!',
	PRODUCT_OUT_OF_STOCK = 'Product is out of stock!',
	PRODUCT_ALREADY_EXISTS = 'Product already exists!',
	PRODUCT_NOT_FOUND = 'Product not found!',

	ORDER_CREATE_FAILED = 'Order creation failed!',
	ORDER_NOT_FOUND = 'Order not found!',
	ORDER_ALREADY_CANCELLED = 'Order already cancelled!',
	PICKUP_NOT_AVAILABLE = 'In-store pickup is not available!',
	DELIVERY_NOT_AVAILABLE = 'Home delivery is not available!',
	INVALID_DELIVERY_ADDRESS = 'Invalid delivery address!',

	ALREADY_REVIEWED = 'You have already reviewed this!',
	CANNOT_REVIEW_OWN_PRODUCT = 'You cannot review your own product!',

	ADMIN_ONLY_ACTION = 'Admin only action!',
	CANNOT_MODIFY_APPROVED_PRODUCT = 'Cannot modify approved product!',
}

export enum Direction {
	ASC = 1,
	DESC = -1,
}

registerEnumType(Direction, {
	name: 'Direction',
});
