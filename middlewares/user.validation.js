const { body, validationResult } = require("express-validator");

const updateProfileValidation =[
    body('name')
    .trim()
    .notEmpty()
    .withMessage("Name is requried")
    .isLength({min:2})
    .withMessage('Name nust be at least 2 characters')
]
const validateRequest =(req,res,next)=>{
    const error = validationResult(req)
    if(!error.isEmpty()){
        return res.status(400).send({
            success:false,
            error:error.array()
        })
    }
    next()
}
module.exports={updateProfileValidation,validateRequest}